---
name: nutrevo-forms
description: Usa in Nutrevo quando scrivi o modifichi un form su web o su mobile - campi, validazione, invio, errori di campo, errori 422 del server, campi dinamici. Dice che si usa react-hook-form con zodResolver e lo schema preso da @nutrevo/contracts, che il form condiviso è un hook di @nutrevo/business-logic (useProductLookupForm, useReviewEditForm, useLoginForm) che espone control, handleSubmit, formState e un onSubmit già cucito sulla mutazione RTK Query, come si lega un campo react-aria-components con Controller sul web e il suo gemello di design-system/mobile, come si riversano gli errori di validazione del server con setError e perché quella voce deve stare in whitelist, e cosa è vietato (stato di form in Redux, validazione a mano, useState per campo).
---

# Nutrevo — form

**react-hook-form + `zodResolver` + schema da `@nutrevo/contracts`.** Sempre, anche per un form con due campi.

Un form di Nutrevo vive in **due posti**: la logica in un hook di `@nutrevo/business-logic`, i campi nei componenti della piattaforma. Il motivo è la regola di `nutrevo-architecture`: web e mobile farebbero la stessa cosa, quindi quella cosa si scrive una volta.

## Lo schema è quello del contratto
Il form valida con **lo stesso schema con cui il backend accetta la richiesta**. Non se ne scrive uno parallelo. Se serve una regola che il contratto non ha, si **estende** con `.extend()` o `.refine()` accanto all'hook: non si riscrive da zero e non si toglie nulla.

## L'hook di form, per intero

```ts
// frontend/packages/business-logic/src/reviewEdits/useReviewEditForm.ts
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { SubmitReviewEditRequestSchema, type SubmitReviewEditRequest } from "@nutrevo/contracts";
import { useSubmitReviewEditMutation } from "@nutrevo/api-client";

export function useReviewEditForm(evaluationId: string, options?: { onDone?: () => void }) {
  const [submitReviewEdit, { isLoading }] = useSubmitReviewEditMutation();

  const { control, handleSubmit, formState, setError, reset } = useForm<SubmitReviewEditRequest>({
    resolver: zodResolver(SubmitReviewEditRequestSchema),
    mode: "onBlur",
    defaultValues: { criterion: "ingredientQuality", proposedScore: 0, rationale: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await submitReviewEdit({ evaluationId, submitReviewEditRequest: values });
    if ("error" in result) {
      applyValidationProblem(result.error, setError);   // 422 → errori sui campi
      return;                                           // ogni altro errore l'ha già gestito il middleware
    }
    reset();
    options?.onDone?.();
  });

  return { control, handleSubmit, formState, onSubmit, isSubmitting: isLoading };
}
```

Regole dell'hook:
- Espone sempre `control`, `handleSubmit`, `formState`, `onSubmit` e `isSubmitting`. **Niente JSX**, nessun import da `react-dom` o `react-native`: deve compilare per entrambe le app.
- L'invio chiama **una mutation RTK Query** (skill `nutrevo-api-client`): niente `fetch`, e `isSubmitting` è il suo `isLoading`, non un `useState`.
- **Niente `try/catch` per mostrare un avviso**: l'errore di rete lo mostra il middleware tramite `onApiError`.
- `defaultValues` dichiarati per intero: un campo che nasce `undefined` diventa non controllato e perde il primo valore digitato.
- I messaggi d'errore vengono **dallo schema Zod** (`z.string().min(1, "La motivazione è obbligatoria")`), non dai componenti.
- Campi ripetuti (ingredienti, segnalazioni) con `useFieldArray`, mai con un array in `useState`.

Gli altri due hook condivisi sono `useProductLookupForm` (`CreateLookupRequestSchema` → `useCreateLookupMutation`, che risponde un `LookupResult`: la schermata ramifica su `status`) e `useLoginForm` (`LoginRequestSchema` → `useLoginMutation`).

## Legare un campo, sul web
Componenti react-aria-components di `@nutrevo/design-system/web`, legati con `Controller`:

```tsx
const { control, onSubmit, formState, isSubmitting } = useReviewEditForm(evaluationId);

<Controller
  control={control}
  name="rationale"
  render={({ field, fieldState }) => (
    <TextField
      name={field.name} value={field.value} onChange={field.onChange} onBlur={field.onBlur}
      isInvalid={fieldState.invalid} validationBehavior="aria"
    >
      <Label>Motivazione</Label>
      <TextArea ref={field.ref} />
      <FieldError>{fieldState.error?.message}</FieldError>
    </TextField>
  )}
/>
<Button type="submit" isDisabled={isSubmitting} onPress={onSubmit}>Proponi la modifica</Button>
```

Ogni campo ha la sua `Label`: i test end-to-end selezionano per ruolo e nome accessibile. Niente `<div onClick>` al posto di un bottone.

## Il gemello su mobile
**Stesso hook, stesso `Controller`**, componenti di `@nutrevo/design-system/mobile`:

```tsx
<Controller
  control={control}
  name="rationale"
  render={({ field, fieldState }) => (
    <TextField
      label="Motivazione" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur}
      errorMessage={fieldState.error?.message}
    />
  )}
/>
```

L'unica differenza fra le due schermate è questa: i componenti e il nome della richiamata di modifica. Se ti accorgi di stare riscrivendo anche la validazione o l'invio, quella parte andava nell'hook.

## Errori di validazione del server
Quando il backend rifiuta per validazione risponde `422` con un `ValidationProblem` (skill `nutrevo-contracts`), che porta `errors: [{ field, code, message }]`. Allora, e solo allora, il form li riversa sui campi:

```ts
for (const e of problem.errors ?? []) setError(e.field as Path<T>, { message: e.message });
```

Perché quell'errore arrivi all'hook invece di diventare un avviso generico, **la sua voce deve stare nella whitelist** di `api-client`, con `status: 422`, l'endpoint e il `reason` che dice che lo gestisce il form. Senza quella voce il middleware mostra un avviso e il campo resta pulito: è il sintomo più comune.

## Cosa è vietato
- Stato del form in Redux: vive in react-hook-form finché non si invia.
- `useState` per campo, validazione scritta a mano, `onChange` che normalizza a mano.
- Uno schema Zod duplicato accanto al form quando il contratto ne ha già uno.
- Logica di form dentro `apps/web` o `apps/mobile`: va nell'hook condiviso.
- `isSubmitting` fatto a mano quando la mutation ha già `isLoading`.
- Date come `Date` nel form: lo schema di rete usa stringhe ISO; la conversione avviene al bordo.

## Prima di dire «fatto»
- `npm run typecheck` verde (è lì che si vede se form e contratto sono disallineati) e `npm run lint` verde, compreso il divieto di import di piattaforma dentro `business-logic`;
- un test di unità sull'hook e un test end-to-end che compila il form, lo invia e verifica l'esito; se il form mostra errori di validazione, anche il caso rosso;
- ogni campo raggiungibile e selezionabile per etichetta, su entrambe le piattaforme.
