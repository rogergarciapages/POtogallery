import { AlbumWorkspace } from "@/components/AlbumWorkspace";
import { INITIAL_ALBUM, INITIAL_TRIP } from "@/lib/demo-seed";

export const metadata = {
  title: "Demo interactiva — POtoalbum",
  description:
    "Explora la experiencia de álbum de POtoalbum sin crear cuenta.",
};

export default function DemoPage() {
  return (
    <AlbumWorkspace initialTrip={INITIAL_TRIP} initialAlbum={INITIAL_ALBUM} />
  );
}
