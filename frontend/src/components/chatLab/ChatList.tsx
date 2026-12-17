import { useState } from "react";
import { ActionIcon, Button, CloseButton, Group, Menu, Modal, ScrollArea, Stack, Text, TextInput, NavLink } from "@mantine/core";

import { useDeleteChat, useRenameChat, type ChatSummary } from "../../api/chatLab";
import { ICON_SIZE, Icons } from "../../ui/icons";

type ChatListProps = {
  chats: ChatSummary[];
  /** Null while a new chat that has no message yet is open. */
  selectedId: number | null;
  onSelect: (chatId: number) => void;
  onNew: () => void;
  /** Called after a chat was deleted, with its id. */
  onDeleted: (chatId: number) => void;
  /** The search over the chats' titles, kept in the address by the page. */
  search: string;
  onSearch: (search: string) => void;
};

/**
 * The chats on the left, full height: a new chat button, a search over the titles, and for each
 * chat a menu to rename or delete it (each asks first).
 */
export function ChatList({ chats, selectedId, onSelect, onNew, onDeleted, search, onSearch }: ChatListProps) {
  const rename = useRenameChat();
  const remove = useDeleteChat();
  const [renaming, setRenaming] = useState<ChatSummary | null>(null);
  const [title, setTitle] = useState("");
  const [deleting, setDeleting] = useState<ChatSummary | null>(null);

  function startRename(chat: ChatSummary) {
    rename.reset();
    setTitle(chat.title);
    setRenaming(chat);
  }

  function startDelete(chat: ChatSummary) {
    remove.reset();
    setDeleting(chat);
  }

  const query = search.trim().toLowerCase();
  const shown = query === "" ? chats : chats.filter((chat) => chat.title.toLowerCase().includes(query));

  return (
    <Stack gap="xs" h="100%">
      <Button variant="light" leftSection={<Icons.add size={ICON_SIZE.button} />} onClick={onNew}>
        New chat
      </Button>
      <TextInput
        size="xs"
        placeholder="Search chats…"
        aria-label="Search the chats"
        leftSection={<Icons.search size={ICON_SIZE.inline} />}
        value={search}
        onChange={(event) => onSearch(event.currentTarget.value)}
        rightSection={search !== "" ? <CloseButton size="xs" aria-label="Clear the search" onClick={() => onSearch("")} /> : undefined}
      />
      <ScrollArea style={{ flex: 1, minHeight: 0 }}>
        <Stack gap={2}>
          {chats.length === 0 && (
            <Text size="sm" c="dimmed" p="xs">
              No chats yet.
            </Text>
          )}
          {chats.length > 0 && shown.length === 0 && (
            <Text size="sm" c="dimmed" p="xs">
              No chat title matches.
            </Text>
          )}
          {shown.map((chat) => (
            <NavLink
              key={chat.id}
              label={chat.title}
              active={chat.id === selectedId}
              onClick={() => onSelect(chat.id)}
              rightSection={
                <Menu position="bottom-end" withinPortal>
                  <Menu.Target>
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="sm"
                      aria-label={`Options for ${chat.title}`}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <Icons.moreActions size={ICON_SIZE.button} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item leftSection={<Icons.edit size={ICON_SIZE.button} />} onClick={() => startRename(chat)}>
                      Rename…
                    </Menu.Item>
                    <Menu.Item
                      color="red"
                      leftSection={<Icons.delete size={ICON_SIZE.button} />}
                      onClick={() => startDelete(chat)}
                    >
                      Delete…
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              }
            />
          ))}
        </Stack>
      </ScrollArea>

      <Modal opened={renaming !== null} onClose={() => setRenaming(null)} title="Rename chat">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (renaming && title.trim() !== "") {
              rename.mutate(
                { chatId: renaming.id, title: title.trim() },
                { onSuccess: () => setRenaming(null) },
              );
            }
          }}
        >
          <Stack>
            <TextInput
              label="Title"
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
              data-autofocus
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setRenaming(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={rename.isPending} disabled={title.trim() === ""}>
                Save
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      <Modal opened={deleting !== null} onClose={() => setDeleting(null)} title={`Delete “${deleting?.title ?? "this chat"}”?`}>
        <Stack>
          <Text>
            Delete “{deleting?.title}” and all its messages? This cannot be undone.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              color="red"
              loading={remove.isPending}
              onClick={() => {
                if (deleting) {
                  const chatId = deleting.id;
                  remove.mutate(chatId, {
                    onSuccess: () => {
                      setDeleting(null);
                      onDeleted(chatId);
                    },
                  });
                }
              }}
            >
              Delete chat
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
