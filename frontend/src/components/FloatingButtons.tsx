// DORMANT: WhatsApp floating button. Wire into Layout.tsx if needed for customer comms.
import React from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { MessageCircle, Phone } from "lucide-react";
import { siteConfig } from "@/site.config";

export default function FloatingButtons() {
  const { t } = useTranslation();
  const whatsappUrl = `https://wa.me/${siteConfig.contact.whatsapp.replace(/[^0-9]/g, "")}`;
  const phoneUrl = `tel:${siteConfig.contact.phone}`;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 mb-10">
      <motion.a
        href={phoneUrl}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20, delay: 1.2 }}
        className="h-12 w-12 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:bg-primary/90 transition-colors"
        aria-label={t("floating.call_us")}
        data-testid="floating-phone-button"
      >
        <Phone className="h-5 w-5" />
      </motion.a>
      <motion.a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20, delay: 1 }}
        className="h-12 w-12 rounded-full bg-green-500 text-white shadow-lg flex items-center justify-center hover:bg-green-600 transition-colors"
        aria-label={t("floating.chat_whatsapp")}
        data-testid="floating-whatsapp-button"
      >
        <MessageCircle className="h-5 w-5" />
      </motion.a>
    </div>
  );
}
