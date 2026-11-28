import type { Metadata } from "next";
import { EditCase } from "./edit-case";

export const metadata: Metadata = { title: "Edit case" };

export default async function EditCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditCase id={Number(id)} />;
}
