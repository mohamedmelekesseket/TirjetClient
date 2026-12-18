"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import { SHIPPING_FEE } from "@/lib/orderPricing";
import logo from "../../../images/logo2 (2).png";
import printStyles from "./order-print-document.module.css";

export type OrderPrintStatus = "pending" | "shipped" | "delivered" | "cancelled";

export interface PrintOrder {
  _id: string;
  orderNumber?: string;
  createdAt: string;
  status: OrderPrintStatus;
  total: number;
  shippingFee?: number;
  paymentMethod?: "card" | "cash_on_delivery";
  user?: { name?: string; email?: string };
  shippingAddress?: {
    fullName?: string;
    phone?: string;
    address?: string;
    city?: string;
    postalCode?: string;
    notes?: string;
  };
  artisanContacts?: { name?: string; phone?: string }[];
  items: {
    product: { title: string } | null;
    quantity: number;
    price: number;
  }[];
}

export function printOrderDocument() {
  requestAnimationFrame(() => {
    const logoImage = document.querySelector<HTMLImageElement>("[data-print-logo]");
    if (!logoImage || logoImage.complete) {
      window.print();
      return;
    }

    const printWhenReady = () => {
      logoImage.removeEventListener("load", printWhenReady);
      logoImage.removeEventListener("error", printWhenReady);
      window.print();
    };

    logoImage.addEventListener("load", printWhenReady, { once: true });
    logoImage.addEventListener("error", printWhenReady, { once: true });
    if (logoImage.complete) printWhenReady();
  });
}

const STATUS_LABELS: Record<OrderPrintStatus, string> = {
  pending: "En attente",
  shipped: "En cours",
  delivered: "Livré",
  cancelled: "Annulé",
};

function formatMoney(amount: number): string {
  return `${amount.toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} TND`;
}

export default function OrderPrintDocument({
  order,
  scope = "full",
}: {
  order: PrintOrder | PrintOrder[];
  scope?: "full" | "artisan";
}) {
  if (typeof document === "undefined") return null;

  const orders = Array.isArray(order) ? order : [order];

  return createPortal(
    <article className={printStyles.printRoot}>
      {orders.map((order) => {
        const displayId = order.orderNumber ?? `#${order._id.slice(-6).toUpperCase()}`;
        const address = order.shippingAddress;
        const itemsSubtotal = order.items.reduce(
          (subtotal, item) => subtotal + item.price * item.quantity,
          0
        );
        const shippingFee = order.shippingFee ?? (address ? SHIPPING_FEE : 0);
        const hasShippingDetails = Boolean(
          address?.address || address?.city || address?.postalCode || address?.notes
        );

        return (
      <div className={printStyles.document} key={order._id}>
        <header className={printStyles.header}>
          <div className={printStyles.branding}>
            <Image src={logo} alt="Tirjet" width={150} priority data-print-logo />
            <h1 className={printStyles.documentTitle}>BON DE COMMANDE</h1>
          </div>
          <div className={printStyles.orderMeta}>
            <div className={printStyles.orderReference}>{displayId}</div>
            <div className={printStyles.muted}>
              Date : {new Date(order.createdAt).toLocaleDateString("fr-FR", {
                day: "2-digit",
                month: "long",
                year: "numeric",
              })}
            </div>
          </div>
        </header>

        <section className={printStyles.section}>
          <h2 className={printStyles.sectionTitle}>Informations client</h2>
          <div className={printStyles.customerGrid}>
            <div className={printStyles.infoBlock}>
              <strong>{address?.fullName || order.user?.name || "Client"}</strong>
              {order.user?.email && <span>{order.user.email}</span>}
              {address?.phone && <span>{address.phone}</span>}
            </div>
            {hasShippingDetails && (
              <div className={printStyles.infoBlock}>
                <strong>Adresse de livraison</strong>
                {address?.address && <span>Adresse : {address.address}</span>}
                {address?.city && <span>Ville : {address.city}</span>}
                {address?.postalCode && <span>Code postal : {address.postalCode}</span>}
                {address?.notes && <span>Instructions (facultatif) : {address.notes}</span>}
              </div>
            )}
          </div>
        </section>

        <section className={printStyles.section}>
          <h2 className={printStyles.sectionTitle}>Articles commandés</h2>
          <table className={printStyles.itemsTable}>
            <thead>
              <tr>
                <th>Produit</th>
                <th>Qté</th>
                <th>Prix unitaire</th>
                <th>Sous-total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, index) => (
                <tr key={`${item.product?.title ?? "product"}-${index}`}>
                  <td>{item.product?.title ?? "Produit indisponible"}</td>
                  <td>{item.quantity}</td>
                  <td>{formatMoney(item.price)}</td>
                  <td>{formatMoney(item.price * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className={printStyles.totals}>
            <div className={printStyles.totalLine}>
              <span>{scope === "artisan" ? "Sous-total de vos articles" : "Sous-total des produits"}</span>
              <span>{formatMoney(itemsSubtotal)}</span>
            </div>
            {shippingFee > 0 && (
              <div className={printStyles.totalLine}>
                <span>{scope === "artisan" ? "Livraison (commande complète)" : "Livraison"}</span>
                <span>{formatMoney(shippingFee)}</span>
              </div>
            )}
            {scope === "full" && (
              <div className={printStyles.totalLine}>
                <span>Total à payer</span>
                <span>{formatMoney(itemsSubtotal + shippingFee)}</span>
              </div>
            )}
            {scope === "artisan" && (
              <div className={printStyles.totalLine}>
                <span>Montant de vos articles</span>
                <span>{formatMoney(itemsSubtotal)}</span>
              </div>
            )}
          </div>
        </section>

        <section className={printStyles.section}>
          <h2 className={printStyles.sectionTitle}>Paiement et statut</h2>
          <div className={printStyles.customerGrid}>
            <div className={printStyles.infoBlock}>
              <strong>Mode de paiement</strong>
              <span>
                {order.paymentMethod === "cash_on_delivery"
                  ? "Paiement à la livraison"
                  : order.paymentMethod === "card"
                  ? "Carte bancaire"
                  : "Non renseigné"}
              </span>
            </div>
            <div className={printStyles.infoBlock}>
              <strong>Statut de la commande</strong>
              <span className={printStyles.status}>{STATUS_LABELS[order.status]}</span>
            </div>
          </div>
        </section>

        <section className={printStyles.section}>
          <h2 className={printStyles.sectionTitle}>Contact</h2>
          <div className={printStyles.customerGrid}>
            <div className={printStyles.infoBlock}>
              <strong>Service client Tirjet</strong>
              <a className={printStyles.contactLink} href="mailto:contact@tirjet.com">
                contact@tirjet.com
              </a>
            </div>
            {order.artisanContacts?.length ? (
              <div className={printStyles.infoBlock}>
                <strong>
                  {order.artisanContacts.length === 1 ? "Votre artisan" : "Artisans"}
                </strong>
                {order.artisanContacts.map((artisan, index) => (
                  <div className={printStyles.artisanContact} key={`${artisan.name ?? "artisan"}-${index}`}>
                    {artisan.name && <span>{artisan.name}</span>}
                    {artisan.phone ? (
                      <a
                        className={printStyles.contactLink}
                        href={`tel:${artisan.phone.replace(/[^\d+]/g, "")}`}
                      >
                        {artisan.phone}
                      </a>
                    ) : (
                      <span>Numéro non renseigné</span>
                    )}
                  </div>
                ))}
                <span>Pour signaler un problème avec un article, contactez l’artisan.</span>
              </div>
            ) : null}
          </div>
        </section>

        <footer className={printStyles.footer}>
          <strong>Tirjet — Culture Amazighe</strong>
          <div>Merci pour votre commande et votre confiance.</div>
        </footer>
      </div>
        );
      })}
    </article>,
    document.body
  );
}
