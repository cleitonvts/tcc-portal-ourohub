"use client";
import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
      <div className="max-w-md w-full">
        <h1 className="text-2xl font-semibold mb-4">Criar conta</h1>
        <SignUp routing="path" path="/sign-up" afterSignUpUrl="/" afterSignInUrl="/" />
      </div>
    </div>
  );
}
