import { redirect } from 'next/navigation';

/** Root page redirects to Swagger UI */
export default function Home() {
  redirect('/docs/swagger');
}
