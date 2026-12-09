import { LayoutTemplate } from "lucide-react";
import { ContinueCard } from "@/components/editor/ContinueCard";
import { PageHeader } from "@/components/editor/PageHeader";
import { OpenZipCard } from "@/components/editor/OpenZipCard";
import { PictureTile } from "@/components/editor/BannerPicture";
import { bannerTypes, contentMarketing as t } from "@/content";
import type { SavedInfo } from "@/lib/saved";


// Start screen of the category: pick a banner type or open an existing zip.
// Every card is built the same way (title, details, button at the bottom) so rows line up.
export function ContentMarketingHome({ onCreate, onUpload, saved, onContinue, onDiscard }: { onCreate: (typeId: string) => void; onUpload: (file: File) => void; saved: SavedInfo | null; onContinue: () => void; onDiscard: () => void }) {
  return (
    <div className="space-y-6">
      <PageHeader icon={LayoutTemplate} title={t.title} intro={t.intro} />

      {saved && <ContinueCard saved={saved} onContinue={onContinue} onDiscard={onDiscard} />}

      <OpenZipCard onUpload={onUpload} />


      {/* v2: the same tiles with a drawing as on the first screen */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {bannerTypes.map((b) => (
          <PictureTile key={b.id} id={b.id} title={b.name} text={b.description} badges={[b.size, b.device]} disabled={!b.ready} soon={t.soon} onOpen={() => onCreate(b.id)} />
        ))}
      </div>
    </div>
  );
}
