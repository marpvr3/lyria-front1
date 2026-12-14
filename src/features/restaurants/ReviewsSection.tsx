import { useState, type FormEvent } from "react";

import { CheckCircle2, ShieldCheck, ShieldX, Star } from "lucide-react";

import { formatReviewDate, useReviews, type Review } from "./reviews";

interface ReviewsSectionProps {
  restaurantId: string;
  diets: string[];
  userRestrictions: string[];
  authorName: string;
}

function Stars({ value, size = 12 }: { value: number; size?: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${value.toFixed(1)} de 5`}>
      {[1, 2, 3, 4, 5].map((index) => (
        <Star
          key={index}
          size={size}
          className="text-leaf"
          fill={index <= Math.round(value) ? "#A3B153" : "none"}
          strokeWidth={1.8}
        />
      ))}
    </span>
  );
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function ReviewItem({ review }: { review: Review }) {
  return (
    <li className="border-b border-sage/10 py-3.5 last:border-b-0">
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-leaf/15 text-[11px] font-extrabold text-sage">
          {initials(review.author)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px] font-extrabold text-[#394032]">
            {review.mine ? `${review.author} (tú)` : review.author}
          </span>
          <span className="flex items-center gap-1.5 text-[10.5px] text-[#394032]/50">
            <Stars value={review.rating} size={10} />
            <span>· {formatReviewDate(review.date)}</span>
          </span>
        </span>
      </div>

      {review.restriction && review.feltSafe !== null && (
        <span
          className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
            review.feltSafe ? "bg-leaf/15 text-sage" : "bg-rose/20 text-sage"
          }`}
        >
          {review.feltSafe ? <ShieldCheck size={11} /> : <ShieldX size={11} />}
          {review.feltSafe ? "Se sintió seguro/a" : "Tuvo dudas"} con {review.restriction}
        </span>
      )}

      {review.text && (
        <p className="mt-1.5 text-[12px] leading-[1.55] text-[#394032]/75">{review.text}</p>
      )}
    </li>
  );
}

export function ReviewsSection({
  restaurantId,
  diets,
  userRestrictions,
  authorName,
}: ReviewsSectionProps) {
  const { reviews, summary, addReview } = useReviews(restaurantId);

  const relevant = userRestrictions.filter((item) => diets.includes(item));
  const restrictionOptions = relevant.length > 0 ? relevant : diets;

  const [showAll, setShowAll] = useState(false);
  const [writing, setWriting] = useState(false);
  const [rating, setRating] = useState(0);
  const [restriction, setRestriction] = useState<string>(restrictionOptions[0] ?? "");
  const [feltSafe, setFeltSafe] = useState<boolean | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [thanks, setThanks] = useState(false);

  const visible = showAll ? reviews : reviews.slice(0, 3);

  function resetForm() {
    setRating(0);
    setFeltSafe(null);
    setText("");
    setError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating === 0) {
      setError("Elige cuántas estrellas le das.");
      return;
    }
    addReview({
      author: authorName,
      rating,
      text: text.trim(),
      restriction: restriction || null,
      feltSafe,
    });
    resetForm();
    setWriting(false);
    setThanks(true);
    window.setTimeout(() => setThanks(false), 3000);
  }

  return (
    <section className="mt-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[16px] font-extrabold tracking-[-0.01em] text-[#394032]">Opiniones</h2>
        {!writing && (
          <button
            type="button"
            onClick={() => {
              setWriting(true);
              setThanks(false);
            }}
            className="rounded-full bg-leaf px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-[0_6px_14px_rgba(163,177,83,0.25)] transition hover:opacity-90"
          >
            Calificar
          </button>
        )}
      </div>

      <div className="flex items-center gap-4 rounded-[18px] bg-cream p-4 ring-1 ring-sage/15">
        <div className="text-center">
          <p className="text-[34px] font-black leading-none text-[#394032]">
            {summary.count ? summary.average.toFixed(1) : "–"}
          </p>
          <div className="mt-1.5 flex justify-center">
            <Stars value={summary.average} />
          </div>
          <p className="mt-1 text-[10px] text-[#394032]/50">
            {summary.count} {summary.count === 1 ? "opinión" : "opiniones"}
          </p>
        </div>

        <ul className="flex-1 space-y-1">
          {([5, 4, 3, 2, 1] as const).map((stars) => {
            const amount = summary.distribution[stars];
            const percent = summary.count ? (amount / summary.count) * 100 : 0;
            return (
              <li key={stars} className="flex items-center gap-2 text-[10px] text-[#394032]/55">
                <span className="w-2 text-right">{stars}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sage/15">
                  <span
                    className="block h-full rounded-full bg-leaf"
                    style={{ width: `${percent}%` }}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {thanks && (
        <p className="mt-3 flex items-center gap-2 rounded-[14px] bg-leaf/15 px-3 py-2.5 text-[11.5px] font-bold text-sage">
          <CheckCircle2 size={15} /> ¡Gracias! Tu opinión ayuda a otras personas con tus mismas restricciones.
        </p>
      )}

      {writing && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-3 space-y-4 rounded-[18px] bg-white p-4 shadow-[0_7px_20px_rgba(57,64,50,0.06)] ring-1 ring-sage/15"
        >
          <div>
            <p className="text-[12px] font-extrabold text-[#394032]">¿Cómo fue tu experiencia?</p>
            <div className="mt-2 flex gap-1.5">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setRating(value);
                    setError(null);
                  }}
                  aria-label={`${value} ${value === 1 ? "estrella" : "estrellas"}`}
                  className="transition hover:scale-110"
                >
                  <Star
                    size={28}
                    strokeWidth={1.6}
                    className="text-leaf"
                    fill={value <= rating ? "#A3B153" : "none"}
                  />
                </button>
              ))}
            </div>
          </div>

          {restrictionOptions.length > 0 && (
            <div>
              <p className="text-[12px] font-extrabold text-[#394032]">¿Te sentiste seguro/a con tu restricción?</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {restrictionOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setRestriction(option)}
                    className={`rounded-full px-3 py-1 text-[10.5px] font-bold transition ${
                      restriction === option
                        ? "bg-sage text-white"
                        : "bg-cream text-[#394032]/65 hover:bg-sage/15"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFeltSafe(true)}
                  className={`flex items-center justify-center gap-1.5 rounded-[12px] py-2 text-[11.5px] font-bold ring-1 transition ${
                    feltSafe === true
                      ? "bg-leaf/15 text-sage ring-leaf"
                      : "bg-white text-[#394032]/60 ring-sage/15"
                  }`}
                >
                  <ShieldCheck size={14} /> Sí, tranquilo/a
                </button>
                <button
                  type="button"
                  onClick={() => setFeltSafe(false)}
                  className={`flex items-center justify-center gap-1.5 rounded-[12px] py-2 text-[11.5px] font-bold ring-1 transition ${
                    feltSafe === false
                      ? "bg-rose/20 text-sage ring-rose"
                      : "bg-white text-[#394032]/60 ring-sage/15"
                  }`}
                >
                  <ShieldX size={14} /> Tuve dudas
                </button>
              </div>
            </div>
          )}

          <label className="block">
            <span className="text-[12px] font-extrabold text-[#394032]">Cuéntanos más (opcional)</span>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="¿Qué pediste? ¿Cómo te atendieron?"
              className="mt-2 w-full resize-none rounded-[14px] bg-cream px-3.5 py-3 text-[12px] text-[#394032] outline-none ring-1 ring-sage/15 placeholder:text-[#394032]/35 focus:ring-leaf"
            />
          </label>

          {error && (
            <p className="rounded-[12px] bg-rose/20 px-3 py-2 text-[11px] font-bold text-sage">{error}</p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setWriting(false);
              }}
              className="h-10 flex-1 rounded-full bg-cream text-[12px] font-extrabold text-[#394032]/70 hover:bg-sage/15"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 flex-1 rounded-full bg-leaf text-[12px] font-extrabold text-white shadow-[0_6px_14px_rgba(163,177,83,0.25)] hover:opacity-90"
            >
              Publicar
            </button>
          </div>
        </form>
      )}

      {reviews.length > 0 && (
        <ul className="mt-2">
          {visible.map((review) => (
            <ReviewItem key={review.id} review={review} />
          ))}
        </ul>
      )}

      {reviews.length > 3 && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="mt-1 w-full rounded-full py-2 text-[12px] font-extrabold text-leaf hover:bg-cream"
        >
          {showAll ? "Ver menos" : `Ver todas las opiniones (${reviews.length})`}
        </button>
      )}
    </section>
  );
}
