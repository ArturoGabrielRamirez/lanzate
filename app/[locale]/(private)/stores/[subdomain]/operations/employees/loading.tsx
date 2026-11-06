import { EmployeesListSkeleton } from '@/features/employees/components/employees-list-skeleton';

/** Loading state of the employees page: the same frame as the loaded one. */
export default function EmployeesLoading() {
  return <EmployeesListSkeleton />;
}
