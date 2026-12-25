import { useRef, useState, type ReactNode } from "react";
import { Paper, Stack } from "@mantine/core";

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
import { useFillHeight } from "../chatLab/useFillHeight";
import { SkeletonRows } from "../../ui/Skeletons";
import { ErrorState } from "../../ui/ErrorState";
import { confirmAction } from "../../ui/confirmAction";
import { urlParam, useUrlState } from "../../ui/useUrlState";
import { LabShell } from "./playground";

const INFO = `A chat with a language model. Pick the model for each message: the whole conversation is sent to it every time, and the answer appears as it is written.

Every message, and every retried answer, is one paid model call; you are asked once per visit. Chats are saved on the server and belong to no project. Enter sends, Shift+Enter starts a new line.`;

/** The open chat (`?chat=12`; none for a new chat) and the search over the titles (`?q=`). */
const CHAT_URL = { chat: urlParam.id(), q: urlParam.string("") };

/**
 * The Text lab (§4.16): the chats beside the open one, filling the window. The open chat is in
 * the address, so a reload, a link or coming back to the tab reopens it; the list has a search
 * over the titles, and every message can be copied. The server keeps each chat and sends the
 * whole conversation to the model each time, so the page only sends the new message.
 */
export function ChatLabPanel() {
  const models = useChatModels();
  const chats = useChats();
  const createChat = useCreateChat();
  const send = useSendMessage();
  const retry = useRetryReply();
  const [url, setUrl] = useUrlState(CHAT_URL);
  const fillRef = useFillHeight<HTMLDivElement>();

  // Null: a new chat that is created when its first message is sent.
  const selectedId = url.chat;
  const chat = useChat(selectedId);
  const refreshChat = useRefreshChat(selectedId);
  // The model of the next message: the one chosen here, else the open chat's, else the default.
  const [chosenModel, setChosenModel] = useState<{ chatId: number | null; model: string } | null>(null);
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

  function select(chatId: number | null) {
    setChosenModel(null);
    setUrl({ chat: chatId }, { history: "push" });
  }

  const shell = (children: ReactNode) => (
    <LabShell description="Chat with a language model, one model per message." info={INFO}>
      {children}
    </LabShell>
  );

  if (models.isPending || chats.isPending) {
    return shell(<SkeletonRows count={6} />);
  }
  if (models.isError || chats.isError) {
    return shell(
      <ErrorState
        title="Could not load the chats"
        error={models.error ?? chats.error}
        onRetry={() => Promise.all([models.refetch(), chats.refetch()])}
        retrying={models.isRefetching || chats.isRefetching}
      />,
    );
  }

  const modelList = models.data.models;
  const summary = selectedId === null ? undefined : chats.data.find((item) => item.id === selectedId);
  const chatModel = summary && modelList.some((item) => item.id === summary.model) ? summary.model : null;
  const picked = chosenModel !== null && chosenModel.chatId === selectedId ? chosenModel.model : null;
  const currentModel = picked ?? chatModel ?? models.data.default_model;
  const busy = activeReply(chat.data) !== null;

  async function sendMessage(content: string) {
    if (!(await approve())) {
      // The composer keeps the text when sending fails.
      throw new Error("Not sent.");
    }
    let chatId = selectedId;
    if (chatId === null) {
      const created = await createChat.mutateAsync(currentModel);
      chatId = created.id;
      setChosenModel({ chatId, model: currentModel });
      setUrl({ chat: chatId }, { history: "replace" });
    }
    await send.mutateAsync({ chatId, content, model: currentModel });
  }

  return shell(
    <div
      ref={fillRef}
      style={{
        display: "grid",
        gridTemplateColumns: "280px minmax(0, 1fr)",
        gap: "var(--mantine-spacing-md)",
        height: "var(--fill-height, 70vh)",
      }}
    >
      <Paper withBorder p="sm" style={{ minHeight: 0, display: "flex", flexDirection: "column" }}>
        <ChatList
          chats={chats.data}
          selectedId={selectedId}
          onSelect={select}
          onNew={() => select(null)}
          onDeleted={(chatId) => {
            if (chatId === selectedId) {
              select(null);
            }
          }}
          search={url.q}
          onSearch={(q) => setUrl({ q })}
        />
      </Paper>
      <Paper withBorder p="md" style={{ minHeight: 0, display: "flex", flexDirection: "column" }}>
        <Stack gap="md" style={{ flex: 1, minHeight: 0 }}>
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
              void approve().then((yes) => yes && retry.mutate({ chatId, messageId, model: null }));
            }}
            onCancelled={() => void refreshChat()}
          />
          <ChatComposer
            models={modelList}
            model={currentModel}
            onModelChange={(model) => setChosenModel({ chatId: selectedId, model })}
            busy={busy}
            onSend={sendMessage}
          />
        </Stack>
      </Paper>
    </div>,
  );
}
