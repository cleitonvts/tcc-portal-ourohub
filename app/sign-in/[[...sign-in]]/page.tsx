"use client";
import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
      <div className="max-w-md w-full">
        <h1 className="text-2xl font-semibold mb-4">Entrar</h1>
        <SignIn routing="path" path="/sign-in" afterSignInUrl="/" afterSignUpUrl="/" />
      </div>
    </div>
  );
}
