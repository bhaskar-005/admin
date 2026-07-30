import { ListRouteSkeleton } from "@/components/route-skeletons";

export default function Loading() {
  return <ListRouteSkeleton columns={9} showFilters={false} />;
}
