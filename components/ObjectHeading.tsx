import { type SkyObjectName, designation } from "@/lib/skyObjects";

/** "M 8" in the accent colour, then "Lagoon Nebula". Goes inside a heading. */
export default function ObjectHeading({ object }: { object: SkyObjectName }) {
  const number = designation(object.key);
  return (
    <>
      {number && <span className="text-torch-bright">{number}</span>}
      {number && object.name && " "}
      {object.name}
    </>
  );
}
