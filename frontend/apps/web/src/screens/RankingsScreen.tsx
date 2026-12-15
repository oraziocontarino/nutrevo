/**
 * Classifiche — the categories, and one category's ranking.
 *
 * Both screens only read: the server orders by `overallScore` and the client
 * neither sorts nor recomputes. `RankingRow` wants the whole accessible sentence
 * of its gauge, which the app writes because the words are the app's.
 *
 * **Only the animal filters here, and there is no sheet.** A ranking *is* the pair
 * (category, species), and the list of categories already enumerates both: age,
 * kind and needs would have nothing to narrow. The pair lives in the link, like
 * every other filter of this application, so a link to «solo i gatti» can be sent
 * to somebody else and opens on what it promised.
 */
import { useCallback, useMemo } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Card,
  EmptyState,
  RankingRow,
  Skeleton,
} from "@nutrevo/design-system/web";
import {
  PRODUCT_FILTER_PARAMS,
  productFiltersFromParams,
  useRanking,
  useRankings,
} from "@nutrevo/business-logic";
import {
  ProductCategorySchema,
  SpeciesSchema,
  toScoreBand,
} from "@nutrevo/contracts";
import type { ProductCategory, Species } from "@nutrevo/contracts";
import { it, productCount, scoreAccessibleLabel, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { BackLink, ScreenHeader } from "../components/ProductCard";
import { FilterBar } from "../components/FilterBar";
import "./screens.css";
import "./ProductScreen.css";

export function RankingsScreen() {
  const { categories, isLoading } = useRankings();
  const [searchParams, setSearchParams] = useSearchParams();

  // The same two ends of the conversion the search screen uses: the species is
  // written and read back by `productFilters`, never spelled out here.
  const species = useMemo(
    () => productFiltersFromParams(Object.fromEntries(searchParams)).species,
    [searchParams],
  );

  const writeSpecies = useCallback(
    (next: Species | undefined) => {
      setSearchParams((current) => {
        const params = new URLSearchParams(current);
        if (next === undefined) {
          params.delete(PRODUCT_FILTER_PARAMS.species);
        } else {
          params.set(PRODUCT_FILTER_PARAMS.species, next);
        }
        return params;
      });
    },
    [setSearchParams],
  );

  const shown =
    species === undefined
      ? categories
      : categories.filter((category) => category.species === species);

  return (
    <>
      <ScreenHeader
        title={it.rankings.title}
        description={it.rankings.description}
      />

      <FilterBar
        {...(species === undefined ? {} : { species })}
        onToggleSpecies={(value) => {
          writeSpecies(value === species ? undefined : value);
        }}
        isEmpty={species === undefined}
        onClear={() => {
          writeSpecies(undefined);
        }}
      />

      <p className="nvw-FilterHint-status" role="status">
        {isLoading ? "" : it.filters.resultsCount(shown.length)}
      </p>

      {isLoading ? (
        <Skeleton shape="block" lines={3} label={it.rankings.loading} />
      ) : shown.length === 0 ? (
        <EmptyState
          title={it.rankings.emptyTitle}
          description={
            species === undefined
              ? it.rankings.emptyDescription
              : it.filters.noResults
          }
        />
      ) : (
        <ul className="nvw-Screen-list" aria-label={it.rankings.listLabel}>
          {shown.map((category) => (
            <li key={`${category.categoryKey}-${category.species}`}>
              <Card as="article" padding="md" elevation="sm">
                <Link
                  className="nvw-ProductCard-title"
                  to={paths.ranking(category.species, category.categoryKey)}
                >
                  {translate.category(category.categoryKey)} ·{" "}
                  {translate.species(category.species)}
                </Link>
                <p className="nvw-Screen-text">
                  {productCount(category.productCount)}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** A key out of the path, parsed against the contract instead of asserted. */
function categoryOf(value: string | undefined): ProductCategory | undefined {
  const parsed = ProductCategorySchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

/** The animal out of the path, parsed the same way: no cast, no assumption. */
function speciesOf(value: string | undefined): Species | undefined {
  const parsed = SpeciesSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function RankingScreen() {
  const navigate = useNavigate();
  const { categoryKey, species: speciesParam } = useParams();
  const category = categoryOf(categoryKey);
  const species = speciesOf(speciesParam);
  const { entries, isLoading } = useRanking(category, species);

  // Half a pair is not a ranking, and a path that carries half of one is a path
  // that was written by hand: the empty state is the honest answer.
  if (category === undefined || species === undefined) {
    return (
      <EmptyState
        title={it.rankings.rankingEmptyTitle}
        description={it.rankings.rankingEmptyDescription}
      />
    );
  }

  return (
    <>
      <BackLink to={paths.rankings} label={it.rankings.backToCategories} />
      {/* The heading names the pair, because the pair is what is being read. */}
      <ScreenHeader
        title={`${translate.category(category)} · ${translate.species(species)}`}
      />

      {isLoading ? (
        <Skeleton shape="block" lines={5} label={it.rankings.loading} />
      ) : entries.length === 0 ? (
        <EmptyState
          title={it.rankings.rankingEmptyTitle}
          description={it.rankings.rankingEmptyDescription}
        />
      ) : (
        <ul className="nvw-Screen-list" aria-label={it.rankings.entriesLabel}>
          {entries.map((entry) => (
            <li key={entry.product.id}>
              <RankingRow
                position={entry.rank}
                name={entry.product.name}
                brand={entry.product.brand}
                score={entry.overallScore}
                grade={entry.grade}
                // The word of a score is `toScoreBand` of the contract, never a map
                // written here: the ranking sends the score and the letter only.
                bandLabel={translate.band(toScoreBand(entry.overallScore))}
                scoreAccessibleLabel={scoreAccessibleLabel(
                  entry.overallScore,
                  entry.grade,
                  toScoreBand(entry.overallScore),
                )}
                {...(entry.product.imageUrl === undefined
                  ? {}
                  : { imageUrl: entry.product.imageUrl })}
                onPress={() => {
                  void navigate(paths.product(entry.product.id));
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
