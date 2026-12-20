
import { useEffect, useState } from "react"
import {
  Wifi,
  Cloud,
  Clock,
  Scissors
} from "lucide-react"

const lines = {
  upload: [
    "Bro, do you have Wi-Fi, or are you borrowing someone's hotspot? ",
    "Is your internet working, or is it coming on foot? ",
    "Looks like your neighbour changed the Wi-Fi password.",
    "Bro, your router need some emotional support.",
    "Bro, give your Wi-Fi some tea. The poor thing is exhausted. ",
    "Bro, you did recharge your 5G plan, right? ",
    "are you having government provided wifi? ",
    "Do one thing, take your phone near the window.",
    "Your internet is also looking for some Monday motivation.",
    "Bro, you should've sent it by pigeon. It would've arrived faster. "
  ],

  prepare: [
    "Hold on a second, be patient. ",
    "the video is just waiting for its Aadhaar verification.",
    "The video is undergoing a background check.",
    "We're marking the video's attendance.",
    "Bring some tea, we're handling a bit of technical work. ",
    "We're explaining to the video that it's about to be chopped into pieces.",
    "The editor is cleaning his glasses. ",
  ],

  queue: [
    "Get in line, bro. Everyone will get their turn.",
    "It's not a Tatkal ticket, bro. You'll have to wait. ",
    "The server is on a tea break right now. ",
    "Looking for VIP entry, are you? ",
    "Bro, everyone wants to go viral. Just wait a little.",
    "The server is human too... well, technically not.",
    "You are in the queue. Please stay on the line. ",
    "this is a queue, not an Instagram Reel that you can skip.",
    "This isn't a government office, Your work will get done.",
    "Your time will come too. "
  ],

  split: [
    "Your video is getting a breakup. ",
    "We're sharpening the scissors. ",
    "It's the video getting chopped up, not your heart.",
    "We'll make the Reel, going viral is your responsibility. ",
    "The video is being divided into parts. Please maintain silence.",
    "The editor isn't even getting paid, yet he's still working.",
    "Think of a caption, We'll keep cutting in the meantime.",
    "Get your hashtags ready ",
    "After all this hard work, if it gets only 12 views, don't blame us.",
    "The video is being cut, not your internet connection.",
    "Just hold on, Oscar-winning editing is in progress. "
  ]
}

export default function WaitNote({
  phase
}: {
  phase: keyof typeof lines
}) {
  const [i, set] = useState(-1)
const [offset] = useState(() =>
  Math.floor(Math.random() * lines[phase].length)
)


  const delay =
    phase === "upload" || phase === "prepare"
      ? 60000
      : 8000

  useEffect(() => {
    const timer = setInterval(() => {
      set(n => n + 1)
    }, delay)

    return () => clearInterval(timer)
  }, [delay])

  if (i < 0) return null

  const Icon = {
    upload: Wifi,
    prepare: Cloud,
    queue: Clock,
    split: Scissors
  }[phase]

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 9,
        background: "var(--active)",
        color: "var(--accent)",
        fontSize: 13,
        borderRadius: 10,
        padding: "10px 12px",
        marginTop: 10,
        lineHeight: 1.45
      }}
    >
      <Icon
        size={17}
        style={{ flexShrink: 0 }}
        aria-hidden="true"
      />

      <span>
        {lines[phase][(i + offset) % lines[phase].length]}
      </span>
    </div>
  )
}
