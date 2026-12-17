import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { Alert, Button, Group, Stack, Stepper, Text, Tooltip } from "@mantine/core";
import { useNavigate } from "react-router";

import { useCharacterOutfits } from "../../api/characterLab";
import { useCreateProject } from "../../api/projects";
import { GuardedModal, serverError, useRequestClose, useUnsavedChanges } from "../../ui/forms";
import type { ConfirmActionOptions } from "../../ui/confirmAction";
import { ICON_SIZE, Icons } from "../../ui/icons";
import kit from "../../ui/kit.module.css";
import {
  DEFAULT_SETTINGS,
  clearLastSettings,
  readLastSettings,
  writeLastSettings,
} from "./lastProjectSettings";
import {
  FormatStep,
  KindStep,
  ReviewStep,
  SpeechStep,
  VisualsStep,
} from "./newProject/NewProjectSteps";
import type { StepProps } from "./newProject/NewProjectSteps";
import {
  CREATE_FIELD_LABELS,
  FIELD_STEP,
  REVIEW_STEP,
  STEPS,
  createBody,
  firstStepWithProblems,
  rememberedSettings,
  stepProblems,
} from "./newProject/newProjectForm";
import type { FieldName, NewProjectForm, StepIndex } from "./newProject/newProjectForm";
import classes from "./newProject/newProject.module.css";

/** Asked before the dialog closes with choices the owner made. */
const DISCARD_NEW_PROJECT: ConfirmActionOptions = {
  title: "Discard this new project?",
  body: "The project is not created and the choices you made here are lost.",
  confirmLabel: "Discard",
  cancelLabel: "Keep editing",
  destructive: true,
};

function startingForm(): NewProjectForm {
  // The settings of the last project that was created; the name is always new.
  return { ...readLastSettings(), name: "", aiSuggestions: false };
}

/**
 * The five steps of a new project (§4.6): Format → Kind → Speech and voice → Visuals → Review.
 * It lives inside the modal, so closing the modal throws the form away (after asking, when the
 * owner changed something).
 */
function NewProjectWizard({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const create = useCreateProject();
  const requestClose = useRequestClose() ?? onClose;
  const [initial] = useState(startingForm);
  const [form, setForm] = useState(initial);
  const [touched, setTouched] = useState(false);
  const [step, setStep] = useState<StepIndex>(0);
  // The furthest step reached, so the step headers can go back and forth up to it.
  const [reached, setReached] = useState<StepIndex>(0);
  // The new project's id once it is created: the dialog closes and its page opens.
  const [createdId, setCreatedId] = useState<number | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const shownStep = useRef(step);

  const dirty = touched && createdId === null && JSON.stringify(form) !== JSON.stringify(initial);
  useUnsavedChanges(dirty, DISCARD_NEW_PROJECT);

  // After the leave guard has let go of the form (same commit, earlier cleanup), so opening the
  // new project does not ask about it.
  const opened = useRef(false);
  useEffect(() => {
    if (createdId !== null && !opened.current) {
      opened.current = true;
      onClose();
      void navigate(`/projects/${createdId}`);
    }
  }, [createdId, onClose, navigate]);

  const resetCreate = create.reset;
  const set = useCallback(
    <K extends FieldName>(field: K, value: NewProjectForm[K]) => {
      setForm((current) => ({ ...current, [field]: value }));
      setTouched(true);
      resetCreate();
    },
    [resetCreate],
  );
  const setQuietly = useCallback(<K extends FieldName>(field: K, value: NewProjectForm[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  }, []);

  // A saved outfit is only kept while it is still one of the presenter's saved outfits.
  const presenterOutfits = useCharacterOutfits(
    form.kind === "explainer" && form.presenterId !== null ? Number(form.presenterId) : null,
  );
  if (
    form.outfitId !== null &&
    presenterOutfits.data !== undefined &&
    !presenterOutfits.data.some((item) => item.id === form.outfitId)
  ) {
    setForm({ ...form, outfitId: null });
  }

  // Each new step starts with the focus on it, so Enter keeps going on.
  useEffect(() => {
    if (shownStep.current === step) {
      return;
    }
    shownStep.current = step;
    const root = formRef.current;
    // The step itself takes the focus (Tab goes on to its first field), so Enter is Next from
    // there; on Review it is the Create project button.
    const target =
      step === REVIEW_STEP
        ? root?.querySelector<HTMLElement>('button[type="submit"]')
        : root?.querySelector<HTMLElement>("[data-step-body]");
    target?.focus({ preventScroll: true });
    // A long step was scrolled down: the next one starts at the top, below the dialog's title.
    root?.querySelector("[data-wizard-steps]")?.scrollIntoView({ block: "start" });
  }, [step]);

  const failure = create.isError ? serverError(create.error, CREATE_FIELD_LABELS) : null;
  const errors: Partial<Record<FieldName, string>> = {};
  for (const field of failure?.fields ?? []) {
    errors[field] = failure?.message;
  }

  const problems = stepProblems(form, step);
  const blockedAt = firstStepWithProblems(form);

  function go(next: StepIndex) {
    setStep(next);
    if (next > reached) {
      setReached(next);
    }
  }

  /** A step header can be opened when it was reached and no earlier step stops the way. */
  function canOpen(target: StepIndex): boolean {
    return target <= reached && (blockedAt === null || target <= blockedAt);
  }

  function resetToDefaults() {
    clearLastSettings();
    setForm((current) => ({ ...DEFAULT_SETTINGS, name: current.name, aiSuggestions: false }));
    setTouched(true);
    create.reset();
  }

  function submit() {
    const body = createBody(form);
    if (body === null || stepProblems(form, REVIEW_STEP).length > 0) {
      return;
    }
    create.mutate(body, {
      onSuccess: (project) => {
        writeLastSettings(rememberedSettings(form));
        setCreatedId(project.id);
      },
      onError: (error) => {
        // A message that names a field opens the step that holds it.
        const named = serverError(error, CREATE_FIELD_LABELS).fields[0];
        if (named !== undefined) {
          setStep(FIELD_STEP[named]);
        }
      },
    });
  }

  /**
   * Enter is Next, and Create project on the Review step: from a text field, a switch or a
   * choice card. Not in a text area (a new line), an open list, or on another button.
   */
  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.altKey || event.nativeEvent.isComposing) {
      return;
    }
    const target = event.target as HTMLElement;
    if (
      target instanceof HTMLTextAreaElement ||
      target.getAttribute("aria-expanded") === "true" ||
      (target.closest("button, a") !== null && target.getAttribute("role") !== "radio")
    ) {
      return;
    }
    event.preventDefault();
    goOn();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    goOn();
  }

  function goOn() {
    if (problems.length > 0 || create.isPending) {
      return;
    }
    if (step === REVIEW_STEP) {
      submit();
    } else {
      go((step + 1) as StepIndex);
    }
  }

  const stepProps: StepProps = { form, set, setQuietly, errors };
  const primaryLabel = step === REVIEW_STEP ? "Create project" : "Next";
  const primary = (
    <Button
      type="submit"
      disabled={problems.length > 0}
      loading={create.isPending}
      rightSection={step === REVIEW_STEP ? undefined : <Icons.next size={ICON_SIZE.button} />}
    >
      {primaryLabel}
    </Button>
  );

  return (
    <form ref={formRef} onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
      <Stack gap="lg">
        <Stepper
          active={step}
          onStepClick={(target) => {
            if (canOpen(target as StepIndex)) {
              setStep(target as StepIndex);
            }
          }}
          size="xs"
          iconSize={26}
          allowNextStepsSelect={false}
          className={classes.stepper}
          data-wizard-steps
        >
          {STEPS.map((label, index) => (
            <Stepper.Step
              key={label}
              label={label}
              allowStepSelect={canOpen(index as StepIndex)}
              completedIcon={<Icons.accepted size={ICON_SIZE.inline} />}
            />
          ))}
        </Stepper>

        <div className={classes.stepBody} data-step-body tabIndex={-1}>
          {step === 0 && <FormatStep {...stepProps} />}
          {step === 1 && <KindStep {...stepProps} />}
          {step === 2 && <SpeechStep {...stepProps} />}
          {step === 3 && <VisualsStep {...stepProps} />}
          {step === REVIEW_STEP && <ReviewStep form={form} onEdit={go} />}
        </div>

        {failure !== null && failure.fields.length === 0 && (
          <Alert color="red" icon={<Icons.problem size={ICON_SIZE.button} />} title="The project was not created">
            {failure.message}
          </Alert>
        )}

        <div className={classes.footer}>
          <Button variant="subtle" color="gray" onClick={resetToDefaults} disabled={create.isPending}>
            Reset to defaults
          </Button>
          <Group gap="sm" wrap="nowrap" justify="flex-end" style={{ flex: 1, minWidth: 0 }}>
            {problems.length > 0 && (
              <Text size="sm" c="dimmed" className={classes.footerHint} title={problems.join(" ")}>
                {problems[0]}
              </Text>
            )}
            <Button variant="default" onClick={requestClose} disabled={create.isPending}>
              Cancel
            </Button>
            {step > 0 && (
              <Button
                variant="default"
                onClick={() => setStep((step - 1) as StepIndex)}
                disabled={create.isPending}
                leftSection={<Icons.previous size={ICON_SIZE.button} />}
              >
                Back
              </Button>
            )}
            {problems.length > 0 ? (
              <Tooltip label={problems.join(" ")} multiline maw={280}>
                <span className={kit.tooltipWrap}>{primary}</span>
              </Tooltip>
            ) : (
              primary
            )}
          </Group>
        </div>
      </Stack>
    </form>
  );
}

/** New project, a dialog in five steps (UX-012). The projects page opens it. */
export function CreateProjectModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  return (
    <GuardedModal
      opened={opened}
      onClose={onClose}
      title="New project"
      size={720}
      discardPrompt={DISCARD_NEW_PROJECT}
    >
      <NewProjectWizard onClose={onClose} />
    </GuardedModal>
  );
}
