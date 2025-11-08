"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SignedIn, useUser, SignOutButton } from "@clerk/nextjs";

export default function Header() {
  const { user } = useUser();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <SignedIn>
      <header className={["nav", scrolled ? "nav-compact" : "nav-expanded"].join(" ")}>
        <div className="nav-inner">
          <nav className="flex items-center gap-2 text-sm" role="navigation" aria-label="NavegaÃ§Ã£o principal">
            <Link href="/">Home</Link>
            <Link href="/#bolsas">Bolsas</Link>
          </nav>
          <div className="right-group flex items-center gap-2">
            <SignOutButton signOutOptions={{ redirectUrl: "/sign-in" }}>
              <button className="signout px-3 py-1.5 text-sm rounded-md">
                <span className="label">Sair</span>
              </button>
            </SignOutButton>
            {user?.imageUrl && (
              <img
                src={user.imageUrl}
                alt="Foto do usuÃ¡rio"
                className="avatar w-8 h-8 rounded-full object-cover border"
              />
            )}
          </div>
        </div>
      </header>
    </SignedIn>
  );
}


