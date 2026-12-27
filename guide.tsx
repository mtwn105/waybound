import React from "react";
import { ArrowUpRight, Heart, ShieldCheck } from "lucide-react";

export function Privacy() {
  return (
    <div className="privacy">
      <ShieldCheck />
      <div>
        <strong>Your trips stay in your browser</strong>
        <p>
          Waybound reads your file, edits trips and creates the video on this
          device. Waybound never uploads your location history. Refreshing or
          closing it clears your trips and edits. Only your theme is remembered.
        </p>
        <p>
          Umami records page views and actions such as imports, playback and
          exports. The app sends settings such as speed and quality. Your file
          name, trip dates, places and coordinates stay private.
        </p>
      </div>
    </div>
  );
}

export function About({ guide }: { guide: () => void }) {
  return (
    <>
      <div className="credits">
        <div className="portrait">
          <img
            width="86"
            height="86"
            src="/wander-with-curls.jpg"
            alt="Mann, @wander.with.curls"
          />
        </div>
        <p>
          Made with <Heart aria-label="love" fill="currentColor" /> by{" "}
          <strong>Amit Wani</strong>
          <br />
          in collaboration with
        </p>
        <a
          href="https://www.instagram.com/wander.with.curls/"
          target="_blank"
          rel="noopener noreferrer"
        >
          @wander.with.curls <ArrowUpRight />
        </a>
      </div>
      <p>
        Waybound turns the places you visited into a travel reel. Choose a few
        trips or replay an entire year on the globe.
      </p>
      <Privacy />
      <button className="primary" onClick={guide}>
        How to make a reel
      </button>
    </>
  );
}
export function Guide({ go }: { go: (name: string) => void }) {
  return (
    <>
      <p>
        Try Play with the sample trips first. To make your own reel, start on
        the phone you travelled with.
      </p>
      <ol className="steps">
        <li>
          <strong>Check your travel history</strong>
          <p>
            Open Google Maps, tap your profile picture and choose{" "}
            <b>Your Timeline</b>. Check a date you travelled. If a trip is
            missing, you can add it by hand in Waybound.
          </p>
        </li>
        <li>
          <strong>Save a copy on your phone</strong>
          <details open>
            <summary>Android</summary>
            <p>
              Open your phone’s Settings. Tap Location → Location services →
              Timeline → Export Timeline data. Tap Continue, choose Downloads
              and tap Save.
            </p>
          </details>
          <details>
            <summary>iPhone or iPad</summary>
            <p>
              In Google Maps, tap your profile picture → Settings → Location
              &amp; Privacy → Export Timeline data. Choose Save to Files, pick a
              folder and tap Save.
            </p>
          </details>
          <p>
            Look for a file ending in <b>.json</b>, usually Timeline.json or
            location-history.json. To use a computer, copy it there with a cable
            or AirDrop.
          </p>
        </li>
        <li>
          <strong>Open the file in Waybound</strong>
          <p>
            Choose Import Timeline → Choose Timeline file. Find the file you
            saved and open it. Your trips replace the sample. If the list looks
            empty, tap the calendar under My travels and choose dates that
            include your trip.
          </p>
        </li>
        <li>
          <strong>Check your stops</strong>
          <p>
            Tap any trip to see it on the globe. Use the pencil to fix a city,
            travel date, vehicle or distance, then save. An ≈ means the distance
            is estimated. Use Add trip for missing journeys.
          </p>
        </li>
        <li>
          <strong>Preview the reel</strong>
          <p>
            Choose a globe with the palette button. Press Play and tap the speed
            beside the progress bar until you like the pace. At 3×, each trip
            takes about 1.3 seconds. At 5×, each trip takes 0.8 seconds.
          </p>
        </li>
        <li>
          <strong>Save and share</strong>
          <p>
            Tap Export video. Choose Full date, Month only or Hide dates. Tap
            Clear all and select the transport types you want, such as Flights
            and Trains. You can change the video speed here too. Pick Quick for
            a faster copy or High quality for smoother motion, then tap Create
            video. Keep the tab open until Save MP4 appears. Tap it and look in
            Downloads. On iPhone, open Files, select the video and tap Share →
            Save Video to put it in Photos.
          </p>
          <p>
            Watch for private dates and locations before sharing. In Instagram,
            tap +, choose Reel and select the video from your gallery.
          </p>
        </li>
      </ol>
      <details>
        <summary>Having trouble?</summary>
        <p>
          If you can’t find the export button, search your phone settings for
          Timeline or check{" "}
          <a
            href="https://support.google.com/maps/answer/6258979"
            target="_blank"
            rel="noreferrer"
          >
            Google Maps Help
          </a>
          . If video creation fails, try Quick in an up-to-date Chrome or Safari
          browser, or select fewer trips with the calendar.
        </p>
      </details>
      <Privacy />
      <button className="primary" onClick={() => go("Import Timeline")}>
        Import Timeline
      </button>
    </>
  );
}
