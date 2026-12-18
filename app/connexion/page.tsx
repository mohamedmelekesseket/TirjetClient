"use client";

import { motion,Variants  } from "framer-motion";
import { signIn } from "next-auth/react";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  Badge,
  Heart,
  Home,
  Languages,
  Leaf,
  LockKeyhole,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import logo from '../../icon2.png'
import { showErrorToast } from "@/lib/toast";
const PILL_TAGS = [
  { Icon: Zap, text: "Droits" },
  { Icon: Leaf, text: "Culture" },
  { Icon: Languages, text: "Langue" },
  { Icon: Badge, text: "Identité" },
] as const;

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
      <path d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z" fill="#FBBC05"/>
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
    </svg>
  );
}

const floatingVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.1,
      duration: 0.6,
      ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] as [number, number, number, number],  // ✅ typed as tuple
    },
  }),
};


export default function LoginPage() {
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  useEffect(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    if (!err) return;
    if (err === "OAuthCallback") {
      showErrorToast(
        "Erreur OAuth. Vérifiez que l’URL Vercel est bien ajoutée dans Google Console (Authorized redirect URIs)."
      );
      return;
    }
    if (err === "OAuthAccountNotLinked") {
      showErrorToast(
        "Ce compte est déjà lié à un autre mode de connexion. Utilisez la méthode utilisée lors de la première connexion."
      );
      return;
    }
    showErrorToast(`Connexion impossible (${err}).`);
  }, []);
    const handleGoogle = async () => {
      try {
        setIsGoogleLoading(true);
        await signIn("google", { callbackUrl: "/" });
      } finally {
        setIsGoogleLoading(false);
      }
    };
  return (
    <div className="lp-root">
      <div className="lp-left">
        <div className="lp-left__overlay" />
        <motion.div
          className="lp-left__top"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.5 }}
        >
          <Link className="lp-brand" href="/">
            <Image src={logo} alt="" width={42} height={42} priority />
            <span>
              <strong>Tamaguit</strong>
              <small>Association Amazighe</small>
            </span>
          </Link>
          <span className="lp-left__badge">ⵜ·ⵍ·ⵣⵣⵣ</span>
        </motion.div>

        <div className="lp-left__bottom">
          <motion.p
            className="lp-left__eyebrow"
            custom={0}
            variants={floatingVariants}
            initial="hidden"
            animate="visible"
          >
            <span /> Nos racines. Notre avenir
          </motion.p>
          <motion.h2
            className="lp-left__title"
            custom={1}
            variants={floatingVariants}
            initial="hidden"
            animate="visible"
          >
            Un héritage vivant.
            <br />
            Un avenir <em>partagé.</em>
          </motion.h2>
          <motion.p
            className="lp-left__intro"
            custom={2}
            variants={floatingVariants}
            initial="hidden"
            animate="visible"
          >
            Association Tamaguit pour les droits,
            <br />
            les libertés et la culture des Amazighs.
          </motion.p>
          <motion.p
            className="lp-left__desc"
            custom={3}
            variants={floatingVariants}
            initial="hidden"
            animate="visible"
          >
            Nous préservons et promouvons le patrimoine millénaire amazigh — langue, culture
            et identité berbère — pour les générations futures.
          </motion.p>

          <motion.div
            className="lp-left__pills"
            custom={4}
            variants={floatingVariants}
            initial="hidden"
            animate="visible"
          >
            {PILL_TAGS.map(({ Icon, text }) => (
              <span key={text} className="lp-left__pill">
                <Icon size={13} aria-hidden="true" />
                {text}
              </span>
            ))}
          </motion.div>
        </div>
        <div className="lp-left__footer">
          <span>Une culture qui nous relie.</span>
          <span aria-hidden="true">✦　✧　✦</span>
        </div>
      </div>

      <div className="lp-right">
        <div className="lp-right__topbar">
          <span>L’espace de notre communauté</span>
          <Link href="/" className="lp-right__home">
            <Home size={16} aria-hidden="true" />
            <span>Accueil</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div className="lp-right__content">
          <motion.div
            className="lp-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] }}
          >
            <motion.div
              className="lp-card__logo"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.12, duration: 0.45 }}
            >
              <Image src={logo} alt="Tirjet" width={58} height={58} priority />
            </motion.div>

            <motion.div
              className="lp-card__heading"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.45 }}
            >
              <span className="lp-card__eyebrow">Bienvenue chez vous</span>
              <h1>Bienvenue sur <em>Tirjet</em></h1>
              <p>Nos racines nous rassemblent.<br />Connectez-vous pour accéder à votre compte.</p>
            </motion.div>

            <motion.div
              className="lp-card__actions"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.45 }}
            >
              <motion.button
                className="lp-oauth-btn lp-oauth-btn--google"
                onClick={handleGoogle}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                disabled={isGoogleLoading}
              >
                <GoogleIcon />
                <span>{isGoogleLoading ? "Connexion..." : "Continuer avec Google"}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </motion.button>
            </motion.div>

            <motion.div
              className="lp-card__divider"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.45 }}
            >
              <LockKeyhole size={12} aria-hidden="true" />
              <span>Connexion sécurisée</span>
            </motion.div>

            <motion.p
              className="lp-card__legal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.48, duration: 0.45 }}
            >
              En vous connectant, vous acceptez nos{" "}
              <Link href="/privacy">conditions d&apos;utilisation</Link> et notre{" "}
              <Link href="/privacy">politique de confidentialité</Link>.
            </motion.p>

            <div className="lp-card__community">
              <Heart size={14} aria-hidden="true" />
              <span>Un espace pour se retrouver et transmettre.</span>
            </div>
          </motion.div>
        </div>

        <footer className="lp-right__footer">
          <span>© 2026 Tamaguit</span>
          <span>Fait avec sens. Et avec cœur.</span>
        </footer>
        <div className="lp-right__pattern" aria-hidden="true">◇　×　◇　×　◇　×　◇　×　◇　×　◇　×　◇　×　◇</div>
      </div>
    </div>
  );
}
