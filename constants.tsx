import { AdventureTopicIcon, AnimalsTopicIcon, FriendshipTopicIcon, MagicTopicIcon, NatureTopicIcon, SpaceTopicIcon } from './components/TopicIcons';
import { Topic } from './types';

export const TOPICS: Topic[] = [
  { name: 'Animals', icon: AnimalsTopicIcon, color: 'from-green-400 to-green-500' },
  { name: 'Adventure', icon: AdventureTopicIcon, color: 'from-yellow-400 to-yellow-500' },
  { name: 'Friendship', icon: FriendshipTopicIcon, color: 'from-pink-400 to-pink-500' },
  { name: 'Magic', icon: MagicTopicIcon, color: 'from-purple-500 to-purple-600' },
  { name: 'Nature', icon: NatureTopicIcon, color: 'from-teal-400 to-teal-500' },
  { name: 'Space', icon: SpaceTopicIcon, color: 'from-indigo-500 to-indigo-600' },
];
