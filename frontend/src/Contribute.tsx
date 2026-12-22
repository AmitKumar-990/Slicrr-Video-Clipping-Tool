import { useRef } from "react";
import { Heart, QrCode, Sparkles, X } from "lucide-react";

declare const SLICRR_QR: boolean;
const qr =
  typeof SLICRR_QR !== "undefined" && SLICRR_QR ? "/contribute-qr.png" : "";

export function Contribute() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <article className="card skincare">
      <div className="routine">
        <Sparkles size={30} />
      </div>
      <h1 className="pagetitle">The skincare fund</h1>
      <p>Contribute a small amount to help me in my skin care routine 😊</p>
      <p>
        My morning routine is simple. Cleanser, sunscreen, then checking why
        your video is still at 27%.
      </p>
      <button className="primary" onClick={() => dialog.current?.showModal()}>
        <Heart size={16} />
        Contribute
      </button>
      <small>
        {qr
          ? "Entirely optional. Slicrr works either way."
          : "Just for fun right now. Payments are off."}
      </small>
      <dialog ref={dialog} aria-labelledby="fund-title">
        <button
          className="icon"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X size={18} />
        </button>
        <h2 id="fund-title">
          {qr ? "Thanks for the glow!" : "A little QR rehearsal"}
        </h2>
        {qr ? (
          <img src={qr} alt="Contribution QR code" />
        ) : (
          <QrCode className="fake-qr" size={172} aria-hidden="true" />
        )}
        <p>
          {qr
            ? "Scan to contribute. Check the recipient before paying."
            : "Demo QR only. No payment can be made. My moisturizer will have to wait. 🥲"}
        </p>
      </dialog>
    </article>
  );
}
