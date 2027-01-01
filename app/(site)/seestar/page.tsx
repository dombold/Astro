import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import Clock from "@/components/Clock";
import { requireSession } from "@/lib/session";
import { sunTimes } from "@/lib/sun";
import { cityOf, dateIn, timeIn, zonedTime } from "@/lib/timeZones";

export const metadata: Metadata = { title: "Seestar" };

const GUIDES = [
  { name: "ZWO's guide to shared telescopes", url: "https://www.seestar.com/blogs/tutorial/seestar-remote-device-sharing-guide" },
  { name: "ZWO's guide to remote control", url: "https://www.seestar.com/blogs/tutorial/seestar-telescope-network-remote-guide" },
];

/** Roughly when the sky is fully dark at the telescope (southern mid-latitudes), as hours. Ends the next morning. */
const DARK_HOURS = [
  { label: "January", month: 1, from: 21, to: 3.5 },
  { label: "July", month: 7, from: 19, to: 5.5 },
];

const now = () => new Date();

/** At the telescope, on the date it is there. */
function sunToday(zone: string, at: Date) {
  const [latitude, longitude] = [process.env.TELESCOPE_LATITUDE, process.env.TELESCOPE_LONGITUDE].map((v) => parseFloat(v ?? ""));
  return Number.isNaN(latitude) || Number.isNaN(longitude) ? null : sunTimes(dateIn(zone, at), latitude, longitude);
}

export default async function SeestarPage() {
  await requireSession();
  // Kept in .env, not in the code: the repository is public.
  const telescope = process.env.TELESCOPE_TIME_ZONE;
  const operator = process.env.OPERATOR_TIME_ZONE;
  const today = now();
  const year = today.getUTCFullYear();
  const sun = telescope && sunToday(telescope, today);
  const facts: [string, ReactNode][] = telescope
    ? [[`Time in ${cityOf(telescope)}`, <Clock key="clock" zone={telescope} initial={timeIn(telescope, today)} />]]
    : [];
  if (telescope && sun) facts.push(["Sunrise", timeIn(telescope, sun.sunrise)], ["Sunset", timeIn(telescope, sun.sunset)]);

  return (
    <div className="max-w-3xl">
      {telescope && (
        <dl className="mb-10 grid grid-cols-3 gap-4 border-b border-line pb-6 tabular-nums">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-dim">{label}</dt>
              <dd className="text-xl sm:text-2xl">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <h1 className="text-4xl">Use the Seestar remotely</h1>
      <p className="mt-4 text-dim">
        You can point the telescope and take photos from anywhere with the Seestar app. Someone still has to put it outside and switch it
        on, so agree a time first.
      </p>

      <section aria-labelledby="first" className="mt-12">
        <h2 id="first" className="text-2xl">
          First time only
        </h2>
        <ol className="mt-4 list-decimal space-y-3 pl-6 marker:text-torch-bright">
          <li>Install the Seestar app, by ZWO, from the App Store or Google Play.</li>
          <li>Create a ZWO account in the app and sign in.</li>
          <li>Send the telescope&rsquo;s owner the email address or phone number you used for the account.</li>
          <li>Wait for a message in the app saying the telescope has been shared with you. It shows when your access starts and ends.</li>
        </ol>
      </section>

      <section aria-labelledby="each" className="mt-12">
        <h2 id="each" className="text-2xl">
          Each session
        </h2>
        <ol className="mt-4 list-decimal space-y-3 pl-6 marker:text-torch-bright">
          <li>Check with the owner that the telescope is outside, level and switched on, and that the sky is clear.</li>
          <li>
            Set your phone&rsquo;s clock to the telescope&rsquo;s time zone{telescope && ` (${cityOf(telescope)})`}. ZWO says remote control
            needs this.
          </li>
          <li>
            Open the Seestar app, tap <strong>Connect Device</strong>, then tap <strong>Connect</strong> on the shared telescope.
          </li>
          <li>Choose a target. The telescope finds it by itself.</li>
          <li>Start imaging and watch the picture build up.</li>
          <li>When you finish, stop imaging but leave the telescope switched on.</li>
          <li>
            On this site, open{" "}
            <Link href="/shoots/import" className="link">
              Import from Seestar
            </Link>{" "}
            and import your session. Wait until it says the files are imported.
          </li>
          <li>Tell the owner they can bring the telescope in, and set your phone&rsquo;s clock back.</li>
        </ol>
      </section>

      {telescope && operator && (
        <section aria-labelledby="dark" className="mt-12">
          <h2 id="dark" className="text-2xl">
            When it&rsquo;s dark there
          </h2>
          <table className="mt-4 w-full border-y border-line text-left tabular-nums">
            <thead className="text-dim">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">
                  <span className="sr-only">Month</span>
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  {cityOf(telescope)}
                </th>
                <th scope="col" className="py-2 font-medium">
                  {cityOf(operator)}
                </th>
              </tr>
            </thead>
            <tbody>
              {DARK_HOURS.map(({ label, month, from, to }) => {
                const start = zonedTime(telescope, year, month, from);
                const end = zonedTime(telescope, year, month, to);
                return (
                  <tr key={label} className="border-t border-line">
                    <th scope="row" className="py-3 pr-4 font-medium">
                      {label}
                    </th>
                    {[telescope, operator].map((zone) => (
                      <td key={zone} className="py-3 pr-4">
                        {timeIn(zone, start)} to {timeIn(zone, end)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-2 text-dim">Approximate. Other months fall in between.</p>
        </section>
      )}

      <section aria-labelledby="rules" className="mt-12">
        <h2 id="rules" className="text-2xl">
          Please remember
        </h2>
        <ul className="mt-4 list-disc space-y-3 pl-6 marker:text-torch-bright">
          <li>
            Import from the Seestar before it&rsquo;s switched off. That saves your images on the server, so you can download them from{" "}
            <Link href="/shoots" className="link">
              Shoots
            </Link>{" "}
            at any time, wherever you are.
          </li>
          <li>Never point the telescope at or near the Sun, and finish before sunrise. Sunlight can destroy the camera.</li>
          <li>Stop if the app shows cloud or the picture disappears, and tell the owner. It could be rain.</li>
          <li>The owner can see when you&rsquo;re connected and can take back control at any time.</li>
        </ul>
      </section>

      <section aria-labelledby="trouble" className="mt-12">
        <h2 id="trouble" className="text-2xl">
          If something goes wrong
        </h2>
        <dl className="mt-4 space-y-4">
          <div>
            <dt className="font-medium">The telescope isn&rsquo;t listed</dt>
            <dd className="text-dim">Your access may not have started yet, or may have run out. Ask the owner to share it again.</dd>
          </div>
          <div>
            <dt className="font-medium">It&rsquo;s listed but offline</dt>
            <dd className="text-dim">Ask the owner to check its Wi-Fi or restart it.</dd>
          </div>
          <div>
            <dt className="font-medium">It&rsquo;s slow to connect</dt>
            <dd className="text-dim">ZWO&rsquo;s servers can be busy. Wait a few minutes and try again.</dd>
          </div>
          <div>
            <dt className="font-medium">You want the raw files</dt>
            <dd className="text-dim">
              While the telescope is still switched on, go to Shoots on this site and choose Import from Seestar. Then open the shoot and
              download the ZIP.
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="guides" className="mt-12">
        <h2 id="guides" className="text-2xl">
          More help
        </h2>
        <ul className="mt-2">
          {GUIDES.map((g) => (
            <li key={g.url}>
              <a href={g.url} target="_blank" rel="noreferrer" className="link inline-flex min-h-11 items-center">
                {g.name}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
