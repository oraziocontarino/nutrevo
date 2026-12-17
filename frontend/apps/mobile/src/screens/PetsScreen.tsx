/**
 * «I miei animali» — the family: who lives with you, how old they are, what they must
 * eat with care.
 *
 * The twin of the web screen, over the same `usePets`. It is a card of the stack entered
 * from «Profilo», which only draws the way in with a session; `RequireAuth` wraps the
 * body all the same, because the hook asks the server as soon as it mounts and a deep
 * link must not reach it as a guest.
 *
 * The first time nobody has any animal, and an empty screen is the worst welcome: the
 * empty list says what this page is for and offers the one thing to do. Removing asks
 * first, and the question says what happens to the animal.
 */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  PetCard,
  Skeleton,
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { usePets } from "@nutrevo/business-logic";
import type { Pet } from "@nutrevo/contracts";
import {
  formatNumber,
  it,
  petAgeLabel,
  petBirthLabel,
  translate,
} from "../i18n/it";
import { PetFormSheet } from "../components/PetFormSheet";
import { Screen, ScreenHeader } from "../components/Screen";
import { RequireAuth } from "../shell/guards";

/** What the open sheet is about: a new animal, or one that exists. */
type Editing = { readonly pet?: Pet };

export function PetsScreen() {
  return <RequireAuth>{() => <PetsList />}</RequireAuth>;
}

function PetsList() {
  const { pets, isEmpty, isLoading, removal } = usePets();
  const [editing, setEditing] = useState<Editing | undefined>(undefined);

  if (isLoading) {
    return (
      <Screen>
        <Skeleton shape="block" lines={3} label={it.pets.loading} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={it.pets.title} description={it.pets.description} />

      {isEmpty ? (
        <EmptyState
          title={it.pets.emptyTitle}
          description={it.pets.emptyDescription}
          action={
            <Button
              onPress={() => {
                setEditing({});
              }}
            >
              {it.pets.add}
            </Button>
          }
        />
      ) : (
        <>
          <Button
            onPress={() => {
              setEditing({});
            }}
          >
            {it.pets.add}
          </Button>
          <View style={styles.list} accessibilityLabel={it.pets.listLabel}>
            {pets.map(({ pet, age }) => (
              <PetCard
                key={pet.id}
                name={pet.name}
                iconKey={pet.icon.key}
                coat={pet.icon.color}
                details={[
                  translate.species(pet.species),
                  age === null
                    ? petBirthLabel(pet.birthDate)
                    : petAgeLabel(age),
                  it.pets.weight(formatNumber(pet.weightKg)),
                ].join(" · ")}
                targets={pet.targets.map((target) =>
                  translate.productTarget(target),
                )}
                targetsLabel={it.pets.targetsLabel}
                noTargetsLabel={it.pets.noTargets}
                edit={{
                  label: it.pets.edit,
                  accessibleLabel: it.pets.editAccessibleLabel(pet.name),
                  onPress: () => {
                    setEditing({ pet });
                  },
                }}
                remove={{
                  label: it.pets.remove,
                  accessibleLabel: it.pets.removeAccessibleLabel(pet.name),
                  onPress: () => {
                    removal.ask(pet.id);
                  },
                }}
              />
            ))}
          </View>
        </>
      )}

      {editing === undefined ? null : (
        <PetFormSheet
          key={editing.pet?.id ?? "new"}
          {...(editing.pet === undefined ? {} : { pet: editing.pet })}
          onClose={() => {
            setEditing(undefined);
          }}
        />
      )}

      <ConfirmDialog
        heading={
          removal.target === undefined
            ? ""
            : it.pets.confirmRemove.heading(removal.target.name)
        }
        consequence={
          removal.target === undefined
            ? ""
            : it.pets.confirmRemove.consequence(removal.target.name)
        }
        isOpen={removal.target !== undefined}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            removal.cancel();
          }
        }}
        confirmLabel={it.pets.confirmRemove.confirm}
        cancelLabel={it.pets.confirmRemove.cancel}
        isPending={removal.isPending}
        onConfirm={() => {
          void removal.confirm();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
});
