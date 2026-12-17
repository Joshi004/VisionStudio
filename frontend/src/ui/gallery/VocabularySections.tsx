import { useState } from "react";
import { Button, Group, Paper, Radio, SimpleGrid, Stack, Table, Text } from "@mantine/core";

import { RegenerateDialog } from "../RegenerateDialog";
import { STATUS, STATUS_KEYS, researchOutcome, toStatus } from "../status";
import type { StatusKey } from "../status";
import { StatusBadge, StatusDot, StatusIcon } from "../StatusBadge";
import { GallerySection, Specimen } from "./GallerySection";

const BOARD_WORDS = ["attention", "owner", "running", "out_of_date", "done", "ready", "waiting", "off"] as const;
const OUTCOMES = ["found", "partial", "not_found", "contradicted", "blocked", "no_result", "invalid"];

/** Every key of the status dictionary in its three forms, with what it means. */
export function StatusSection() {
  return (
    <GallerySection
      id="status"
      title="Status"
      description="One dictionary (ui/status.ts): every status is one of these keys, shown as StatusBadge, StatusDot in dense lists, or StatusIcon. The API's words become keys through toStatus."
    >
      <Paper withBorder p={0}>
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Key</Table.Th>
              <Table.Th>Badge</Table.Th>
              <Table.Th>Dot</Table.Th>
              <Table.Th>Icon</Table.Th>
              <Table.Th>Meaning</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {STATUS_KEYS.map((key) => (
              <Table.Tr key={key}>
                <Table.Td>
                  <Text size="xs" ff="monospace">
                    {key}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <StatusBadge status={key} />
                </Table.Td>
                <Table.Td>
                  <StatusDot status={key} />
                </Table.Td>
                <Table.Td>
                  <StatusIcon status={key} />
                </Table.Td>
                <Table.Td>
                  <Text size="sm" c="dimmed">
                    {STATUS[key].meaning}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="Sizes" note="xs in dense rows, sm by default, md in a page header">
          <Group gap="xs" align="center">
            <StatusBadge status="done" size="xs" />
            <StatusBadge status="done" size="sm" />
            <StatusBadge status="done" size="md" />
            <StatusBadge status="needs_you" size="lg" />
          </Group>
        </Specimen>
        <Specimen label="With a detail on hover" note="what exactly, never a second word">
          <Group gap="xs">
            <StatusBadge status="running" detail="Making the sound" />
            <StatusBadge status="done" detail="Uploaded 12 Dec" />
            <StatusBadge status="failed" detail="The remote server did not answer." />
          </Group>
        </Specimen>
        <Specimen label="The board's words" note="attention is a problem, owner needs you">
          <Group gap="xs">
            {BOARD_WORDS.map((word) => (
              <StatusBadge key={word} status={toStatus(word, "board")} detail={`API: ${word}`} />
            ))}
          </Group>
        </Specimen>
        <Specimen label="Research outcomes" note="their own words, drawn as the key of the same meaning">
          <Group gap="xs">
            {OUTCOMES.map((word) => {
              const outcome = researchOutcome(word);
              return <StatusBadge key={word} status={outcome.status} label={outcome.label} />;
            })}
          </Group>
        </Specimen>
        <Specimen label="Dots in a dense list">
          <Stack gap={6}>
            {(["done", "running", "out_of_date", "failed", "not_started"] as StatusKey[]).map((key, index) => (
              <Group key={key} gap="xs">
                <StatusDot status={key} />
                <Text size="sm">Scene {index + 1}</Text>
              </Group>
            ))}
          </Stack>
        </Specimen>
        <Specimen label="Without the icon" note="where a row of badges would repeat it">
          <Group gap="xs">
            <StatusBadge status="in_use" withIcon={false} />
            <StatusBadge status="locked" withIcon={false} />
          </Group>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

type Example = "required" | "optional" | "overwrite" | "busy" | null;

/** The one note dialog, opened for real with each of its options. Nothing is sent. */
export function RegenerateSection() {
  const [open, setOpen] = useState<Example>(null);
  const [what, setWhat] = useState("brief");
  const close = () => setOpen(null);
  const pretend = () => new Promise<void>((resolve) => window.setTimeout(resolve, 600));
  return (
    <GallerySection
      id="regenerate"
      title="Regenerate with a note"
      description="RegenerateDialog is the app's one note dialog: what it regenerates, a note (required or optional), the cost line and, where the newest version is the owner's own, overwrite consent. It is the confirmation; nothing asks again. ⌘/Ctrl + Enter sends."
    >
      <Group gap="sm">
        <Button variant="default" onClick={() => setOpen("required")}>
          Note required
        </Button>
        <Button variant="default" onClick={() => setOpen("optional")}>
          Note optional, with a choice
        </Button>
        <Button variant="default" onClick={() => setOpen("overwrite")}>
          With overwrite consent
        </Button>
        <Button variant="default" onClick={() => setOpen("busy")}>
          Busy (disabled)
        </Button>
      </Group>
      <RegenerateDialog
        opened={open === "required"}
        onClose={close}
        title="Regenerate the prompt of shot 3 with a note"
        description="The model reads your note with the prompt you see now and writes the prompt again. The earlier versions stay."
        note="required"
        cost={{ paidCalls: 1 }}
        onSubmit={pretend}
      />
      <RegenerateDialog
        opened={open === "optional"}
        onClose={close}
        title="Regenerate graphic 4"
        note="optional"
        cost={{ paidCalls: what === "brief" ? 2 : 1 }}
        initialNote="Make the numbers larger."
        onSubmit={pretend}
      >
        <Radio.Group label="What to regenerate" value={what} onChange={setWhat}>
          <Stack gap={6} mt={6}>
            <Radio value="brief" label="A new brief, then a new graphic" />
            <Radio value="graphics" label="A new graphic from this brief (v2)" />
          </Stack>
        </Radio.Group>
      </RegenerateDialog>
      <RegenerateDialog
        opened={open === "overwrite"}
        onClose={close}
        title="Regenerate the definition of shot 2 with a note"
        note="required"
        notice="The newest version was written by you."
        overwrite="Put the model's new version above mine (mine stays in the list of versions)"
        cost={{ paidCalls: 1 }}
        onSubmit={pretend}
      />
      <RegenerateDialog
        opened={open === "busy"}
        onClose={close}
        title="Regenerate graphic 4"
        note="optional"
        busyReason="The graphic is being made. Wait for it to finish."
        cost={{ paidCalls: 1 }}
        onSubmit={pretend}
      />
    </GallerySection>
  );
}
