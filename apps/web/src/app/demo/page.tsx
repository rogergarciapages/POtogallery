import { AlbumWorkspace } from "@/components/AlbumWorkspace";
import { INITIAL_ALBUM, INITIAL_TRIP } from "@/lib/demo-seed";

export const metadata = {
  title: "Demo interactiva — gitphoto",
  description:
    "Explora la experiencia de álbum de gitphoto sin crear cuenta.",
};

export default function DemoPage() {
  return (
    <AlbumWorkspace initialTrip={INITIAL_TRIP} initialAlbum={INITIAL_ALBUM} />
  );
}
