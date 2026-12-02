"use client";

import { motion } from "framer-motion";

export default function Loading() {
  return (
    <main className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#08080d] text-white">
      <div className="text-center">
        <motion.div
          className="mx-auto mb-8 h-16 w-16 rounded-2xl border border-purple-500/40 flex items-center justify-center"
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        >
          <div className="h-8 w-8 rounded-lg bg-purple-500 shadow-[0_0_30px_rgba(168,85,247,0.7)]" />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-xl font-semibold tracking-[0.35em]"
        >
          BEYOND THE FRAME
        </motion.h1>

        <p className="mt-3 text-xs tracking-[0.3em] text-gray-500">
          CREATING EXPERIENCE
        </p>

        <div className="mt-8 h-[2px] w-48 overflow-hidden bg-white/10 mx-auto">
          <motion.div
            className="h-full bg-purple-500"
            animate={{ x: [-192, 192] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
      </div>
    </main>
  );
}
