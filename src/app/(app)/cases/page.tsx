import type { Metadata } from "next";
import { CasesPage as Client } from "./client";

export const metadata: Metadata = { title: "Cases" };

export default function CasesPage() {
  return <Client />;
}
