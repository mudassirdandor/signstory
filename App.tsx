import React, { useState, useCallback, useEffect } from 'react';
import LoginPage from './components/LoginPage';
import TopicExplorerPage from './components/TopicExplorerPage';
import StoryPage from './components/StoryPage';
import QuizPage from './components/QuizPage';
import ProgressDashboardPage from './components/ProgressDashboardPage';
import TeacherDashboardPage from './components/TeacherDashboardPage';
import ProfilePage from './components/ProfilePage';
import LoadingSpinner from './components/LoadingSpinner';
import { generateStory } from './services/geminiService';
import { Page, User, Story } from './types';
import { LogoIcon, DashboardIcon, LogoutIcon, MenuIcon } from './components/IconComponents';
import { supabase } from './services/supabaseClient';
import { getStoryById, clearUserCache } from './services/databaseService';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import LanguageSwitcher from './components/LanguageSwitcher';
import Sidebar from './components/Sidebar';
import ThemeSwitcher from './components/ThemeSwitcher';

const AppContent: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>(Page.LOGIN);
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const [story, setStory] = useState<Story | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [viewingStudent, setViewingStudent] = useState<{id: string, name: string} | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 768);

  const { t, language } = useLanguage();
  
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  useEffect(() => {
    let mounted = true;

    // Handles user session setup. 
    // Optimization: Sets user state IMMEDIATELY with session data, then fetches profile data in background.
    const handleSessionUser = async (currentUser: any) => {
        if (!mounted) return;

        try {
            const meta = currentUser.user_metadata || {};
            
            // 1. Optimistic Update: Set basic user details immediately so UI loads
            const basicUser: User = {
                id: currentUser.id,
                email: currentUser.email!,
                name: meta.full_name || currentUser.email!,
                role: meta.role || 'student',
                class_code: meta.class_code,
                avatar_name: meta.avatar_name,
                school_name: meta.school_name,
                specialization: meta.specialization,
                contact_number: meta.contact_number,
                father_name: meta.father_name,
                date_of_birth: meta.date_of_birth,
                current_class: meta.current_class,
                parent_contact_number: meta.parent_contact_number
            };

            setUser(basicUser);
            setCurrentPage(prevPage => 
                prevPage === Page.LOGIN ? Page.TOPIC_EXPLORER : prevPage
            );

            // 2. Background Fetch: Get the COMPLETE profile from the profiles table
            // This ensures we have the latest data from DB (which might differ from auth metadata)
            const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', currentUser.id)
                .single();

            if (mounted && !profileError && profile) {
                setUser(prev => prev ? { 
                    ...prev, 
                    avatar_name: profile.avatar_name,
                    // Sync profile fields from DB
                    name: profile.full_name || prev.name,
                    school_name: profile.school_name,
                    specialization: profile.specialization,
                    contact_number: profile.contact_number,
                    father_name: profile.father_name,
                    date_of_birth: profile.date_of_birth,
                    current_class: profile.current_class,
                    parent_contact_number: profile.parent_contact_number
                } : null);
            }

        } catch (err) {
            console.error("Critical error setting session user:", err);
            // Even if profile fetch fails, we keep the user logged in with basic details
            // Only logout if something fundamental is broken with the session object
            if (!user) {
                 setUser(null);
                 setCurrentPage(Page.LOGIN);
            }
        }
    };

    const initializeSession = async () => {
        // Failsafe: If loading takes more than 4 seconds, force login screen
        const safetyTimeout = setTimeout(() => {
            if (mounted && user === undefined) {
                console.warn("Session initialization timed out. Forcing login screen.");
                setUser(null);
                setCurrentPage(Page.LOGIN);
            }
        }, 4000);

        try {
            // Get session from local storage if available
            const { data: { session }, error } = await supabase.auth.getSession();
            
            clearTimeout(safetyTimeout); // Clear timeout if we get a response

            if (error) {
                console.warn("Session check error:", error.message);
                if (mounted) {
                    setUser(null);
                    setCurrentPage(Page.LOGIN);
                }
                return;
            }

            if (mounted) {
                if (session?.user) {
                    await handleSessionUser(session.user);
                } else {
                    setUser(null);
                    setCurrentPage(Page.LOGIN);
                }
            }
        } catch (e) {
            console.error("Unexpected error during session init:", e);
            if (mounted) {
                 setUser(null);
                 setCurrentPage(Page.LOGIN);
            }
        }
    };
    
    initializeSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (!mounted) return;
        
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
             if (session?.user) {
                 await handleSessionUser(session.user);
             }
        } else if (event === 'SIGNED_OUT') {
            setUser(null);
            setCurrentPage(Page.LOGIN);
        }
    });

    return () => {
        mounted = false;
        subscription.unsubscribe();
    };
  }, []);
  
  const handleUserUpdate = (updates: Partial<User>) => {
    setUser(prevUser => prevUser ? { ...prevUser, ...updates } : null);
  };

  const handleLogin = (loggedInUser: User) => {
    setUser(loggedInUser);
    setCurrentPage(Page.TOPIC_EXPLORER);
  };

  const handleSelectTopic = useCallback(async (topic: string, illustrationStyle: string, lang: string) => {
    setSelectedTopic(topic);
    setCurrentPage(Page.STORY_VIEW);
    setIsLoading(true);
    setLoadingMessage(t('app.loadingStory', { topic }));
    setError(null);
    try {
      const generatedStory = await generateStory(topic, illustrationStyle, lang);
      setStory(generatedStory);
    } catch (err: any) {
      if (err.message === 'AI_RESPONSE_MALFORMED') {
        setError(t('app.errorStoryAI'));
      } else {
        // This covers STORY_GENERATION_FAILED and other potential errors
        setError(t('app.errorStoryNetwork'));
      }
      console.error("Story generation failed:", err instanceof Error ? err.message : String(err));
      setCurrentPage(Page.TOPIC_EXPLORER);
    } finally {
      setIsLoading(false);
    }
  }, [t]);
  
  const handleStoryGenerated = (generatedStory: Story) => {
    setStory(generatedStory);
    setSelectedTopic(generatedStory.topic); // The custom prompt is the topic
    setCurrentPage(Page.STORY_VIEW);
    setError(null); // Clear previous global errors
  };

  const handleViewSavedStory = async (storyId: number) => {
    setIsLoading(true);
    setLoadingMessage(t('app.loadingSavedStory'));
    setError(null);
    setCurrentPage(Page.STORY_VIEW);
    try {
      const savedStory = await getStoryById(storyId);
      if (savedStory) {
        setStory(savedStory);
        setSelectedTopic(savedStory.topic);
      } else {
        throw new Error(`Story with ID ${storyId} not found.`);
      }
    } catch (err) {
      setError(t('app.errorSavedStory'));
      console.error("Failed to view saved story:", err instanceof Error ? err.message : String(err));
      setCurrentPage(Page.TOPIC_EXPLORER);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleGoBackToTopics = () => {
    setStory(null);
    setSelectedTopic('');
    setViewingStudent(null);
    setCurrentPage(Page.TOPIC_EXPLORER);
  };
  
  const handleGoToDashboard = () => {
    if (user?.role === 'teacher') {
      setCurrentPage(Page.TEACHER_DASHBOARD);
    } else {
      setCurrentPage(Page.DASHBOARD);
    }
  };

  const handleGoToProfile = () => {
      setCurrentPage(Page.PROFILE);
  }

  const handleViewStudentDashboard = (student: { id: string, name: string }) => {
    setViewingStudent(student);
    setCurrentPage(Page.DASHBOARD);
  };

  const handleBackToTeacherDashboard = () => {
    setViewingStudent(null);
    setCurrentPage(Page.TEACHER_DASHBOARD);
  }

  const handleStartQuiz = () => {
    setCurrentPage(Page.QUIZ);
  };

  const handleBackToStory = () => {
    setCurrentPage(Page.STORY_VIEW);
  };

  const handleLogout = async () => {
    try {
        if (user) {
            clearUserCache(user.id);
        }
        await supabase.auth.signOut();
    } catch (e) {
        console.error("Logout exception:", e);
    } finally {
        setUser(null);
        setStory(null);
        setSelectedTopic('');
        setViewingStudent(null);
        setCurrentPage(Page.LOGIN);
    }
  }

  const renderContent = () => {
    // If user is explicitly undefined, we are initializing. 
    if (user === undefined) {
       return <div className="flex flex-col items-center justify-center h-full min-h-[calc(100vh-200px)]">
                <LoadingSpinner />
                <p className="text-xl text-gray-600 dark:text-gray-300 mt-4 animate-pulse">{t('app.loadingInitial')}</p>
              </div>;
    }
    
    // If loading a story (isLoading true), show spinner, unless we are on Topic Explorer (where we might show local loading state)
    // Note: The original condition `isLoading && currentPage !== Page.TOPIC_EXPLORER` was creating visual jumps.
    // If we are navigating to Story View, we show the global spinner.
    if (isLoading && currentPage === Page.STORY_VIEW) {
         return <div className="flex flex-col items-center justify-center h-full min-h-[calc(100vh-200px)]">
            <LoadingSpinner />
            <p className="text-xl text-gray-600 dark:text-gray-300 mt-4 animate-pulse">{loadingMessage}</p>
          </div>;
    }
    
    if (!user) {
      return <LoginPage onLogin={handleLogin} />;
    }

    switch (currentPage) {
      case Page.TOPIC_EXPLORER:
        return <TopicExplorerPage user={user} onSelectTopic={handleSelectTopic} onViewSavedStory={handleViewSavedStory} onStoryGenerated={handleStoryGenerated} />;
      case Page.STORY_VIEW:
        if (story) {
          return <StoryPage user={user} story={story} onGoBack={handleGoBackToTopics} onStartQuiz={handleStartQuiz} />;
        }
        handleGoBackToTopics();
        return null;
      case Page.QUIZ:
        if(story) {
          return <QuizPage user={user} story={story} onGoBack={handleBackToStory} />;
        }
        handleGoBackToTopics();
        return null;
      case Page.DASHBOARD:
        return <ProgressDashboardPage 
                  user={user} 
                  onGoBack={viewingStudent ? handleBackToTeacherDashboard : handleGoBackToTopics} 
                  onViewStory={handleViewSavedStory}
                  viewingStudent={viewingStudent}
                />;
      case Page.TEACHER_DASHBOARD:
        if (user.role === 'teacher') {
            return <TeacherDashboardPage user={user} onGoBack={handleGoBackToTopics} onViewStudent={handleViewStudentDashboard} />;
        }
        handleGoBackToTopics();
        return null;
      case Page.PROFILE:
        return <ProfilePage user={user} onGoBack={handleGoToDashboard} onUserUpdate={handleUserUpdate} />;
      default:
        return <LoginPage onLogin={handleLogin} />;
    }
  };

  return (
    // Changed bg-slate-50 to transparent/custom gradient handled by children or main container styles
    <div className="flex min-h-screen w-full bg-slate-50 dark:bg-slate-900 text-gray-800 dark:text-gray-200 overflow-x-hidden relative">
      {user && (
        <Sidebar
          user={user}
          currentPage={currentPage}
          onNavigateHome={handleGoBackToTopics}
          onNavigateDashboard={handleGoToDashboard}
          onNavigateProfile={handleGoToProfile}
          onLogout={handleLogout}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col w-full transition-all duration-300 ease-in-out ${user && isSidebarOpen ? 'md:ml-64 rtl:md:mr-64 rtl:md:ml-0' : ''}`}>
        {user && (
          <header className="bg-white dark:bg-slate-800 shadow-sm px-3 py-2 sm:p-4 flex justify-between items-center sticky top-0 z-40 border-b border-gray-200 dark:border-slate-700 w-full">
            <div className="flex items-center gap-2">
               <button
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-slate-700"
                  aria-label="Toggle menu"
               >
                  <MenuIcon className="h-6 w-6 text-gray-600 dark:text-gray-300" />
               </button>
               {/* Hidden text on mobile to save space, visible on larger screens if sidebar is closed/mobile layout */}
               <button onClick={handleGoBackToTopics} className="flex items-center gap-2 md:hidden">
                  <LogoIcon className="h-8 w-8 text-blue-500" />
                  <h1 className="text-xl font-bold text-blue-600 font-display hidden sm:block">SignStory AI</h1>
               </button>
            </div>
            <div className="flex items-center gap-2 sm:gap-4">
                {/* Hidden on mobile to save space, accessible via sidebar */}
                <button
                    onClick={handleGoToDashboard}
                    className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-slate-700 hidden sm:block"
                    aria-label={t('header.dashboard')}
                >
                    <DashboardIcon className="w-6 h-6 text-gray-600 dark:text-gray-300" />
                </button>
                 <ThemeSwitcher />
                 <LanguageSwitcher />
                 <button
                    onClick={handleLogout}
                    className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-slate-700 flex-shrink-0"
                    aria-label={t('header.logout')}
                >
                    <LogoutIcon className="w-6 h-6 text-red-500" />
                </button>
            </div>
          </header>
        )}
        
        {/* Main rendering area - removed rigid padding constraints for immersive views */}
        <main className={`flex-grow w-full max-w-[100vw] ${currentPage === Page.STORY_VIEW ? '' : 'p-4 sm:p-8'}`}>
          {error && currentPage === Page.TOPIC_EXPLORER && (
            <div className="bg-red-100 border-l-4 rtl:border-r-4 rtl:border-l-0 border-red-500 text-red-700 p-4 mb-6 rounded-md" role="alert">
              <p className="font-bold">{t('app.errorOhNo')}</p>
              <p>{error}</p>
            </div>
          )}
          <div key={currentPage} className="fade-in h-full w-full">
            {renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
};


const App: React.FC = () => (
  <LanguageProvider>
    <AppContent />
  </LanguageProvider>
);

export default App;