import { Alert, Code, Stack, Text } from "@mantine/core";

import { useHealth } from "../api/health";

/** Shown on every page while the data folder cannot be used: what is wrong and how to fix it. */
export function DataFolderBanner() {
  const { data } = useHealth();
  if (!data || data.data_folder.ok) {
    return null;
  }

  const folder = data.data_folder.host_path;
  return (
    <Alert color="orange" title="The data folder is not ready" mb="md">
      <Stack gap="xs">
        <Text size="sm">{data.data_folder.problem}</Text>
        <Text size="sm">Create it once on the Mac, then reload this page:</Text>
        <Code block>{`mkdir -p ${folder}\ntouch ${folder}/.demo-lab-files`}</Code>
      </Stack>
    </Alert>
  );
}
