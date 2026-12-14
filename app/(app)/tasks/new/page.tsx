import type { Metadata } from "next";
import { TaskEntry } from "@/components/tasks/TaskEntry";

export const metadata: Metadata = { title: "Add a Task" };

export default function NewTaskPage() {
  return <TaskEntry />;
}
