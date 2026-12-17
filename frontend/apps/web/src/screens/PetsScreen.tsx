/**
 * «I miei animali» — the family: who lives with you, how old they are, what they must
 * eat with care.
 *
 * Private, and only reachable from the account: a guest does not see the entry and a
 * bookmark of this address lands on the sign in form (`RequireAuth` in the router).
 *
 * The first time nobody has any animal, and an empty screen is the worst welcome: the
 * empty list says what this page is for and offers the one thing to do, the same button
 * the full list has at the top.
 *
 * Removing asks first, and the question says what happens to the animal
 * (`ConfirmDialog.consequence` is required for that reason). Everything else — the ages,
 * the conversation about the removal — is `usePets`; the phone mounts the same hook.
 */
import { useState } from "react";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  PetCard,
  Skeleton,
} from "@nutrevo/design-system/web";
import { usePets } from "@nutrevo/business-logic";
import type { Pet } from "@nutrevo/contracts";
import {
  it,
  formatNumber,
  petAgeLabel,
  petBirthLabel,
  translate,
} from "../i18n/it";
import { ScreenHeader } from "../components/ProductCard";
import { PetFormDialog } from "../components/PetFormDialog";
import "./screens.css";
import "./PetsScreen.css";

/** What the open dialog is about: a new animal, or one that exists. */
type Editing = { readonly pet?: Pet };

export function PetsScreen() {
  const { pets, isEmpty, isLoading, removal } = usePets();
  const [editing, setEditing] = useState<Editing | undefined>(undefined);

  const close = (): void => {
    setEditing(undefined);
  };

  if (isLoading) {
    return <Skeleton shape="block" lines={3} label={it.pets.loading} />;
  }

  return (
    <>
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
          <div className="nvw-Screen-actions">
            <Button
              onPress={() => {
                setEditing({});
              }}
            >
              {it.pets.add}
            </Button>
          </div>
          <ul className="nvw-Pets-list" aria-label={it.pets.listLabel}>
            {pets.map(({ pet, age }) => (
              <li key={pet.id}>
                <PetCard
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
              </li>
            ))}
          </ul>
        </>
      )}

      {editing === undefined ? null : (
        <PetFormDialog
          key={editing.pet?.id ?? "new"}
          {...(editing.pet === undefined ? {} : { pet: editing.pet })}
          onClose={close}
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
    </>
  );
}
