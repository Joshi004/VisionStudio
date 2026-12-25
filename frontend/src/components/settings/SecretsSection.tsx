import { Text } from "@mantine/core";

import type { components } from "../../api/schema";
import { FormSection } from "../../ui/forms";
import { StatusBadge } from "../../ui/StatusBadge";
import classes from "./settings.module.css";

type SecretStatus = components["schemas"]["SecretStatus"];

/**
 * The "Secrets" group of Settings: whether each key is set. The keys live in .env and are never
 * sent to the browser, so the page can only say set or not set; they are changed in .env, never
 * here.
 */
export function SecretsSection({ secrets }: { secrets: readonly SecretStatus[] }) {
  return (
    <FormSection
      title="API keys"
      description="Read from .env when the backend starts. They are never shown or sent to the browser."
      info="To change a key, edit `.env` and restart the backend (`docker compose up -d backend`)."
    >
      <div>
        {secrets.map((secret) => (
          <div key={secret.name} className={classes.secret}>
            <div>
              <Text size="sm" fw={600}>
                {secret.label}
              </Text>
              <Text size="xs" c="dimmed">
                <span className={classes.code}>{secret.name}</span> in .env
              </Text>
            </div>
            {secret.is_set ? (
              <StatusBadge status="done" label="Key set" />
            ) : (
              <StatusBadge status="needs_you" label="Key not set" detail={`Add ${secret.name} to .env.`} />
            )}
          </div>
        ))}
      </div>
    </FormSection>
  );
}
