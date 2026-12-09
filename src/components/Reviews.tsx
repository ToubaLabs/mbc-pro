"use client";

import { useEffect, useState } from "react";
import Link from "@/i18n/LocalizedLink";
import { site } from "@/data/site";
import { useI18n } from "@/i18n/context";
import { localeTag } from "@/i18n/locales";

type Review = { id: number; name: string; rating: number; message: string; createdAt: string };
type ReviewPage = { reviews: Review[]; hasMore: boolean };
const endpoint = site.proApi.baseUrl ? `${site.proApi.baseUrl.replace(/\/$/, "")}/reviews` : "";

async function loadReviews(before?: number, signal?: AbortSignal): Promise<ReviewPage> {
  if (!endpoint) throw new Error("API indisponible");
  const res = await fetch(before ? `${endpoint}?before=${before}` : endpoint, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export default function Reviews() {
  const { locale, t } = useI18n();
  const c = t.reviews;
  const [reviews, setReviews] = useState<Review[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [name, setName] = useState("");
  const [rating, setRating] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<"success" | "error" | "limit" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    loadReviews(undefined, controller.signal).then((page) => {
      setReviews(page.reviews);
      setHasMore(page.hasMore);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        console.error("Chargement des avis impossible", error);
        setLoadError(true);
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, []);

  async function more() {
    setLoading(true);
    setLoadError(false);
    try {
      const page = await loadReviews(reviews.at(-1)?.id);
      setReviews((previous) => [...previous, ...page.reviews]);
      setHasMore(page.hasMore);
    } catch (error) {
      console.error("Chargement des avis impossible", error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setStatus(null);
    try {
      if (!endpoint) throw new Error("API indisponible");
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), rating: Number(rating), message: message.trim(), consent }),
      });
      if (res.status === 429) {
        setStatus("limit");
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const review: Review = await res.json();
      setReviews((previous) => [review, ...previous]);
      setName("");
      setRating("");
      setMessage("");
      setConsent(false);
      setStatus("success");
    } catch (error) {
      console.error("Envoi de l'avis impossible", error);
      setStatus("error");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="section" id="avis">
      <div className="container">
        <div className="section-head">
          <span className="kicker">{c.kicker}</span>
          <h2 className="display-l">{c.title}</h2>
          <p className="muted">{c.unverified}</p>
        </div>
        {loading && <p role="status">{c.loading}</p>}
        {loadError && <p role="alert">{c.loadError}</p>}
        {loadError && <button type="button" className="btn btn--secondary" disabled={loading} onClick={more}>{c.retry}</button>}
        {!loading && !loadError && reviews.length === 0 && <p className="muted">{c.empty}</p>}
        {reviews.length > 0 && (
          <div className="carousel">
            {reviews.map((review) => (
              <figure className="card card--pad testimonial" key={review.id}>
                <div className="gold" aria-label={c.ratingOption.replace("{n}", String(review.rating))}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</div>
                <blockquote style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{review.message}</blockquote>
                <figcaption><span className="label">{review.name}</span> · <time className="caption muted" dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString(localeTag[locale], { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Monaco" })}</time></figcaption>
              </figure>
            ))}
          </div>
        )}
        {hasMore && <button type="button" className="btn btn--secondary" disabled={loading} onClick={more}>{c.more}</button>}
        <form className="card card--pad stack" style={{ maxWidth: 720, marginTop: 32 }} onSubmit={submit}>
          <h3 className="display-s">{c.formTitle}</h3>
          <label className="field"><span className="field-label">{c.name}</span><input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} required /></label>
          <label className="field"><span className="field-label">{c.rating}</span><select value={rating} onChange={(e) => setRating(e.target.value)} required><option value="" disabled>—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{c.ratingOption.replace("{n}", String(n))}</option>)}</select></label>
          <label className="field"><span className="field-label">{c.message}</span><textarea value={message} onChange={(e) => setMessage(e.target.value)} minLength={10} maxLength={1000} required /></label>
          <label className="body-s" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />{c.consent}</label>
          <Link href="/confidentialite/" className="link">{t.footer.privacy}</Link>
          <div><button type="submit" className="btn btn--primary" disabled={sending || loading}>{sending ? c.sending : c.submit}</button></div>
          {status && <p role={status === "success" ? "status" : "alert"}>{status === "success" ? c.success : status === "limit" ? c.rateLimit : c.sendError}</p>}
        </form>
      </div>
    </section>
  );
}
