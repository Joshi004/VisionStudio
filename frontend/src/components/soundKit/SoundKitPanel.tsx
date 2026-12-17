import { Button, Group, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";

import { describeError } from "../../api/errors";
import { useCopyAppTakes, useSoundKit, type KitRole, type SoundKit } from "../../api/soundKit";
import { SoundKitRolePage } from "./SoundKitRolePage";
import { kindText, targetStatus, targetText, workingCount } from "./soundKitView";
import { StatusBadge } from "../../ui/status";
import { useOpenKitRole } from "./useOpenKitRole";
import { SkeletonCards } from "../../ui/Skeletons";
import { ErrorState } from "../../ui/ErrorState";
import { notify } from "../../ui/notify";

/**
 * The Sound kit tab (SND-004): one library of short sounds for the graphics of every video. Each
 * role is a kind of motion (a pop, a tick, a swish…). The owner generates takes for a role,
 * listens, and keeps the good ones. The open role is in the address (`?role=pop`).
 */
export function SoundKitPanel() {
  const kit = useSoundKit();
  const [openName, openRole] = useOpenKitRole();

  if (kit.isPending) {
    return <SkeletonCards count={6} cols={3} />;
  }
  if (kit.isError) {
    return (
      <ErrorState
        title="Could not load the sound kit"
        error={kit.error}
        onRetry={kit.refetch}
        retrying={kit.isRefetching}
      />
    );
  }

  const role = kit.data.roles.find((item) => item.name === openName);
  if (role) {
    return (
      <SoundKitRolePage key={role.name} kit={kit.data} role={role} onBack={() => openRole(null)} />
    );
  }
  return <Overview kit={kit.data} onOpen={openRole} />;
}

function Overview({ kit, onOpen }: { kit: SoundKit; onOpen: (name: string) => void }) {
  return (
    <Stack gap="md" maw={1100}>
      <Paper withBorder p="md">
        <Stack gap="xs">
          <Text size="sm" maw={820}>
            The kit is one library of short sounds for the graphics of every video. Each role is a
            kind of motion. Open a role to generate takes for it, listen, and keep the good ones.
            Every take is brought to the same loudness ({kit.kit_level_lufs} LUFS at its loudest),
            so the takes of one role sound alike, and the video plays them in turn so a sound
            heard often never repeats exactly.
          </Text>
          <CopyAppTakes />
        </Stack>
      </Paper>

      <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }}>
        {kit.roles.map((role) => (
          <RoleCard key={role.name} role={role} working={workingCount(kit, role)} onOpen={onOpen} />
        ))}
      </SimpleGrid>
    </Stack>
  );
}

function RoleCard({
  role,
  working,
  onOpen,
}: {
  role: KitRole;
  working: number;
  onOpen: (name: string) => void;
}) {
  return (
    <Paper withBorder p="md">
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <Title order={4}>{role.label}</Title>
          <StatusBadge status={targetStatus(role)} label={targetText(role)} />
        </Group>
        <Text size="xs" c="dimmed">
          {kindText(role)}
        </Text>
        <Text size="sm">
          {role.candidates} to listen to
          {role.dropped > 0 ? `, ${role.dropped} dismissed` : ""}
          {working > 0 ? `, ${working} being made` : ""}.
        </Text>
        <Group>
          <Button size="xs" variant="light" onClick={() => onOpen(role.name)}>
            Open
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

function CopyAppTakes() {
  const copy = useCopyAppTakes();
  return (
    <Stack gap={4}>
      <Group gap="sm">
        <Button
          size="xs"
          variant="default"
          onClick={() =>
            copy.mutate(undefined, {
              onSuccess: (result) =>
                notify.success(
                  result.copied > 0
                    ? `${result.copied} copied. They are being cut into takes.`
                    : "There was nothing new to copy.",
                ),
            })
          }
          loading={copy.isPending}
        >
          Copy the app's graphic whooshes into Swish
        </Button>
        <Text size="xs" c="dimmed">
          Every graphic sound effect the projects made, passed and not rejected, becomes a swish
          candidate. Nothing runs on the remote server.
        </Text>
      </Group>
      {copy.isError && (
        <Text size="sm" c="red">
          {describeError(copy.error)}
        </Text>
      )}
    </Stack>
  );
}
