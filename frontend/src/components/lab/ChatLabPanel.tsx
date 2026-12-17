import { useRef, useState } from "react";
import { Group, Paper, Stack, Text } from "@mantine/core";

import {
  activeReply,
  useChat,
  useChatModels,
  useChats,
  useCreateChat,
  useRefreshChat,
  useRetryReply,
  useSendMessage,
} from "../../api/chatLab";
import { ChatComposer } from "../chatLab/ChatComposer";
import { ChatList } from "../chatLab/ChatList";
import { ChatThread } from "../chatLab/ChatThread";
import { SkeletonRows } from "../../ui/Skeletons";
import { ErrorState } from "../../ui/ErrorState";
import { confirmAction } from "../../ui/confirmAction";

/**
 * The Text lab: a chat with a language model chosen for every message. The chats are saved on
 * the server, which sends the whole conversation to the model each time, so the page only sends
 * the new message. An answer is saved while it is written and appears as it grows.
 */
export function ChatLabPanel() {
  const models = useChatModels();
  const chats = useChats();
  const createChat = useCreateChat();
  const send = useSendMessage();
  const retry = useRetryReply();

  // Null: a new chat that is created when its first message is sent.
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // The model of the next message. It follows the chat that is opened.
  const [model, setModel] = useState<string | null>(null);
  const chat = useChat(selectedId);
  const refreshChat = useRefreshChat(selectedId);
  // Every message is one paid call. The owner is asked once per visit, not at every message.
  const approved = useRef(false);

  async function approve(): Promise<boolean> {
    if (approved.current) {
      return true;
    }
    approved.current = await confirmAction({
      title: "Chat with a paid model?",
      body: "Every message you send, and every retried answer, is one paid model call. You are not asked again until you leave this page.",
      cost: { paidCalls: 1 },
      confirmLabel: "Send",
    });
    return approved.current;
  }

  if (models.isPending || chats.isPending) {
    return <SkeletonRows count={6} />;
  }
  if (models.isError || chats.isError) {
    return (
      <ErrorState
        title="Could not load the chats"
        error={models.error ?? chats.error}
        onRetry={() => Promise.all([models.refetch(), chats.refetch()])}
        retrying={models.isRefetching || chats.isRefetching}
      />
    );
  }

  const modelList = models.data.models;
  const currentModel = model ?? models.data.default_model;
  const busy = activeReply(chat.data) !== null;

  function select(chatId: number) {
    setSelectedId(chatId);
    const summary = chats.data?.find((item) => item.id === chatId);
    if (summary && modelList.some((item) => item.id === summary.model)) {
      setModel(summary.model);
    }
  }

  async function sendMessage(content: string) {
    if (!(await approve())) {
      // The composer keeps the text when sending fails.
      throw new Error("Not sent.");
    }
    let chatId = selectedId;
    if (chatId === null) {
      const created = await createChat.mutateAsync(currentModel);
      chatId = created.id;
      setSelectedId(chatId);
    }
    await send.mutateAsync({ chatId, content, model: currentModel });
  }

  return (
    <Stack gap="md" maw={1300}>
      <Text c="dimmed">
        Chat with a model. Pick the model for each message; the whole conversation is sent to it
        every time. Answers appear as they are written.
      </Text>
      <Group align="flex-start" wrap="nowrap" gap="md">
        <Paper withBorder p="sm" w={260} style={{ flexShrink: 0 }}>
          <ChatList
            chats={chats.data}
            selectedId={selectedId}
            onSelect={select}
            onNew={() => setSelectedId(null)}
            onDeleted={(chatId) => {
              if (chatId === selectedId) {
                setSelectedId(null);
              }
            }}
          />
        </Paper>
        <Paper withBorder p="md" style={{ flex: 1, minWidth: 0 }}>
          <Stack gap="md">
            {chat.isError && selectedId !== null && (
              <ErrorState
                size="sm"
                title="Could not load the chat"
                error={chat.error}
                onRetry={chat.refetch}
                retrying={chat.isRefetching}
              />
            )}
            <ChatThread
              chat={selectedId === null ? undefined : chat.data}
              models={modelList}
              retrying={retry.isPending}
              onRetry={(messageId) => {
                if (selectedId === null) {
                  return;
                }
                const chatId = selectedId;
                void approve().then(
                  (yes) => yes && retry.mutate({ chatId, messageId, model: null }),
                );
              }}
              onCancelled={() => void refreshChat()}
            />
            <ChatComposer
              models={modelList}
              model={currentModel}
              onModelChange={setModel}
              busy={busy}
              onSend={sendMessage}
            />
          </Stack>
        </Paper>
      </Group>
    </Stack>
  );
}
