import { ListRouteSkeleton } from "@/components/route-skeletons";

export default function Loading() {
  return <ListRouteSkeleton columns={8} showFilters={false} />;
}
