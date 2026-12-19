import { redirect } from "next/navigation";

// /staff opens the orders (tasks) list.
export default function StaffHome() {
  redirect("/staff/tasks");
}
