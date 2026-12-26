"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Heart as IHeart } from "lucide-react";

export default function WishlistButton({
  onChange,
}: { onChange?: (saved: boolean) => void } = {}) {
  const [open, setOpen] = useState(false);

  return (
    <motion.button
      type="button"
      className="grid place-items-center size-16 rounded-full bg-white text-red-500 shadow-lg"
      whileTap={{ scale: 0.7 }}
      animate={{ rotate: open ? [0, -16, 12, 0] : 0 }}
      aria-label="Wishlist"
      aria-pressed={open}
      onClick={() => {
        setOpen(!open);
        onChange?.(!open);
      }}
    >
      <IHeart size={30} fill={open ? "currentColor" : "none"} />
    </motion.button>
  );
}
