import { useEffect, useState } from "react";
import { faqItems as defaultFaqItems } from "../data/faq.js";
import { apiFetch } from "../lib/api.js";

export default function FAQ() {
  const [faqItems, setFaqItems] = useState(defaultFaqItems);

  useEffect(() => {
    apiFetch("/api/content/faq")
      .then((data) => {
        if (Array.isArray(data.faqItems) && data.faqItems.length > 0) {
          setFaqItems(data.faqItems);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="faq-list">
      {faqItems.map((item) => (
        <details key={item.id || item.question} className="faq-item">
          <summary>{item.question}</summary>
          <div>{item.answer}</div>
        </details>
      ))}
    </div>
  );
}
