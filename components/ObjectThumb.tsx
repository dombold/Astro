/** Small square picture of an object from one of its final images; a plain square if it has none. Decorative. */
export default function ObjectThumb({ photoId }: { photoId?: string }) {
  return (
    <div className="size-24 shrink-0 overflow-hidden rounded-sm bg-panel sm:size-32">
      {photoId && (
        // eslint-disable-next-line @next/next/no-img-element -- private, already resized
        <img src={`/api/photos/${photoId}/preview?size=thumb`} alt="" className="size-full object-cover" />
      )}
    </div>
  );
}
