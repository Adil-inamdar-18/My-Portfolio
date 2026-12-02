
"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6 bg-[#08080d] text-white">
      <div className="text-center max-w-xl">
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-purple-400 tracking-[0.4em] text-sm mb-5"
        >
          BEYOND THE FRAME
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-8xl md:text-9xl font-bold gradient-text"
        >
          404
        </motion.h1>

        <h2 className="text-2xl md:text-3xl font-semibold mt-6">
          Lost Beyond the Frame?
        </h2>

        <p className="text-gray-400 mt-4 leading-relaxed">
          Looks like this page doesn't exist. Let's get you back to the experience.
        </p>

        <Link
          href="/"
          className="inline-flex items-center gap-2 mt-8 px-6 py-3 rounded-full bg-purple-600 hover:bg-purple-500 transition-colors"
        >
          <ArrowLeft size={18} />
          Back to Home
        </Link>
      </div>
    </main>
  );
}
