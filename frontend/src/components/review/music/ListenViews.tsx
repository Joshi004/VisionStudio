import { ListenDetails } from "./ListenDetails";
import { ListenFocus, type ListenViewProps } from "./ListenFocus";
import { MUSIC_TAKE_FOCUS, SOUND_TAKE_FOCUS } from "./listenItems";

/* The focus and details of the music and sound effects reviews, each with its own focused takes. */

type ViewProps = Omit<ListenViewProps, "store">;

export function MusicFocus(props: ViewProps) {
  return <ListenFocus {...props} store={MUSIC_TAKE_FOCUS} />;
}

export function MusicDetails(props: ViewProps) {
  return <ListenDetails {...props} store={MUSIC_TAKE_FOCUS} />;
}

export function SoundFocus(props: ViewProps) {
  return <ListenFocus {...props} store={SOUND_TAKE_FOCUS} />;
}

export function SoundDetails(props: ViewProps) {
  return <ListenDetails {...props} store={SOUND_TAKE_FOCUS} />;
}
