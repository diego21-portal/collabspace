import { SearchScreen } from '@/features/resources/search-screen';
import { useAuth } from '@/providers/auth-provider';
export default function Route(){const {user}=useAuth();return <SearchScreen key={user?.id}/>;}
