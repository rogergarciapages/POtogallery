import { AlbumWorkspace } from "@/components/AlbumWorkspace";
import { INITIAL_ALBUM, INITIAL_TRIP } from "@/lib/demo-seed";

export default function HomePage() {
  return (
    <AlbumWorkspace initialTrip={INITIAL_TRIP} initialAlbum={INITIAL_ALBUM} />
  );
}
