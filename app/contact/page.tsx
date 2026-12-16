"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, Home, LifeBuoy, Send, ShieldCheck } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const subjects = [
  "Order issue",
  "Damaged or incorrect product",
  "Product question",
  "Artisan partnership",
  "Other",
] as const;

const initialForm = {
  fullName: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
};

export default function ContactPage() {
  const [form, setForm] = useState(initialForm);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function updateField(field: keyof typeof initialForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setNotice(null);

    try {
      const response = await fetch(`${API}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "We couldn't send your message. Please try again.");
      }

      setForm(initialForm);
      setNotice({ type: "success", text: result.message || "Your message has been sent to the Tirjet team." });
    } catch (error: unknown) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : "We couldn't send your message. Please try again.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="contact-page">
      <div className="contact-container">
        <div className="contact-intro">
          <div>
            <p className="contact-eyebrow">Support</p>
            <h1>Contact us</h1>
            <p className="contact-description">
              A late order, a damaged product, or just a question? Send us a message and
              the Tirjet team will get back to you by email.
            </p>
          </div>
          <Link className="contact-home-button" href="/" aria-label="Go to homepage" title="Home">
            <Home size={20} aria-hidden="true" />
          </Link>
        </div>

        <div className="contact-content">
          <aside className="contact-sidebar">
            <section className="contact-info-card">
              <div className="contact-icon-badge"><LifeBuoy size={20} aria-hidden="true" /></div>
              <h2>For a faster answer</h2>
              <ul>
                <li><Check size={15} aria-hidden="true" /> Describe the issue and include the product name or order date if helpful.</li>
                <li><Check size={15} aria-hidden="true" /> Make sure your email address is correct so we can reply.</li>
                <li><Check size={15} aria-hidden="true" /> You do not need to provide an order number.</li>
              </ul>
              <a className="contact-email-link" href="mailto:contact@tirjet.com">
                contact@tirjet.com
              </a>
            </section>

            <section className="contact-privacy-card">
              <ShieldCheck size={21} aria-hidden="true" />
              <p>
                Your message is saved securely for the Tirjet team to review. Your details
                are used only to respond to you.
              </p>
            </section>
          </aside>

          <form className="contact-form-card" onSubmit={handleSubmit}>
            <div className="contact-two-columns">
              <div className="contact-field">
                <label htmlFor="contact-name">Full name</label>
                <input
                  autoComplete="name"
                  id="contact-name"
                  maxLength={100}
                  onChange={(event) => updateField("fullName", event.target.value)}
                  placeholder="Your name"
                  required
                  value={form.fullName}
                />
              </div>
              <div className="contact-field">
                <label htmlFor="contact-email">E-mail</label>
                <input
                  autoComplete="email"
                  id="contact-email"
                  maxLength={254}
                  onChange={(event) => updateField("email", event.target.value)}
                  placeholder="you@example.com"
                  required
                  type="email"
                  value={form.email}
                />
              </div>
            </div>

            <div className="contact-field">
              <label htmlFor="contact-phone">Phone number <span>(optional)</span></label>
              <input
                autoComplete="tel"
                id="contact-phone"
                maxLength={32}
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="+216 XX XXX XXX"
                type="tel"
                value={form.phone}
              />
            </div>

            <div className="contact-field">
              <label htmlFor="contact-subject">Subject</label>
              <select
                id="contact-subject"
                onChange={(event) => updateField("subject", event.target.value)}
                required
                value={form.subject}
              >
                <option value="" disabled>Choose a subject...</option>
                {subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
              </select>
            </div>

            <div className="contact-field">
              <label htmlFor="contact-message">Your message</label>
              <textarea
                id="contact-message"
                maxLength={2000}
                minLength={10}
                onChange={(event) => updateField("message", event.target.value)}
                placeholder="Describe the problem or question..."
                required
                rows={5}
                value={form.message}
              />
              <div className="contact-character-count">{form.message.length} / 2000</div>
            </div>

            {notice && (
              <p
                className={`contact-${notice.type}-notice`}
                role={notice.type === "error" ? "alert" : "status"}
              >
                {notice.text}
              </p>
            )}

            <button className="contact-submit-button" disabled={sending} type="submit">
              {sending ? "Sending..." : "Send message"}
              <Send size={16} aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
