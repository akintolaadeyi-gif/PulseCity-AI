import CityAnalytics from './components/CityAnalytics';
import { prepareReportImage } from './lib/prepareReportImage';
import ResponseCoordination from './components/ResponseCoordination';
import RiskReviewQueue from './components/RiskReviewQueue';
import IncidentCorrelation from './components/IncidentCorrelation';
import AIReportAssessment from './components/AIReportAssessment';
import MapView from './MapView';
import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';
import './App.css';
import './PulseCity.css';

const REGION_CENTER = { lat: 5.95, lng: 8.65 };

const LOCALITIES = [
  'Abi', 'Akamkpa', 'Akpabuyo', 'Bakassi',
  'Bekwarra', 'Biase', 'Boki', 'Calabar',
  'Etung', 'Ikom', 'Obanliku', 'Obubra',
  'Obudu', 'Odukpani', 'Ogoja', 'Yakurr', 'Yala',
];

const isRegionalIssue = issue =>
  [...LOCALITIES, 'Calabar Municipal', 'Calabar South', 'Cross River']
    .includes(issue.city);


const CATEGORIES = [
  { id: 'drainage', label: 'Blocked Drainage', emoji: '💧', color: '#0d9488' },
  { id: 'erosion', label: 'Soil Erosion', emoji: '⛰️', color: '#a16207' },
  { id: 'landslide', label: 'Landslide', emoji: '⚠️', color: '#b91c1c' },
  { id: 'structural', label: 'Structural Hazard', emoji: '🏚️', color: '#dc2626' },
  { id: 'waste', label: 'Waste & Sanitation', emoji: '🗑️', color: '#64748b' },
  { id: 'health', label: 'Public Health', emoji: '🏥', color: '#db2777' },
  { id: 'safety', label: 'Public Safety', emoji: '🛡️', color: '#ea580c' },
  { id: 'other', label: 'Other Concern', emoji: '📍', color: '#475569' },
  { id: 'pothole', label: 'Pothole', emoji: '🔴', color: '#e63946' },
  { id: 'flood', label: 'Flood', emoji: '🟠', color: '#f4a261' },
  { id: 'fixed_road', label: 'Fixed Road', emoji: '🟢', color: '#2a9d8f' },
  { id: 'water', label: 'Water Issue', emoji: '🔵', color: '#457b9d' },
  { id: 'electricity', label: 'Electricity', emoji: '🟣', color: '#9b5de5' },
  { id: 'school', label: 'School', emoji: '⚫', color: '#343a40' },
];


const STATUSES = ['open', 'verified', 'assigned', 'in-progress', 'completed'];

const STATUS_LABELS = {
  open: 'Created',
  verified: 'Verified',
  assigned: 'Assigned',
  'in-progress': 'Repair Started',
  completed: 'Completed',
};

const getCategory = (id) => CATEGORIES.find((c) => c.id === id);
const getPinColor = (id) => getCategory(id)?.color || '#777777';

export default function App() {
  const [user, setUser] = useState(null);
  const [reportLocality, setReportLocality] = useState('');
  const [roleProfile, setRoleProfile] = useState(null);
  const userRole =
    user && roleProfile?.userId === user.id
      ? roleProfile.role
      : 'citizen';
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState(() =>
    new URLSearchParams(window.location.search).has('recovery')
      ? 'reset'
      : 'login'
  );
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [issues, setIssues] = useState([]);
  const submittingRef = useRef(false);
  const [submittingReport, setSubmittingReport] = useState(false);

  const [issuesError, setIssuesError] = useState('');
  const [issuesLoading, setIssuesLoading] = useState(true);

  const [selected, setSelected] = useState(null);
  const [isReporting, setIsReporting] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [pendingLocation, setPendingLocation] = useState(null);
  const [newTitle, setNewTitle] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [aiAssessment, setAiAssessment] = useState(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [signedPhoto, setSignedPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [votedIssues, setVotedIssues] = useState(new Set());
  const [timeline, setTimeline] = useState([]);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [viewMode, setViewMode] = useState('all');

  // Admin-specific state
  const [staffMembers, setStaffMembers] = useState([]);
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDateRange, setFilterDateRange] = useState('all');
  const [filterAssignedStaff, setFilterAssignedStaff] = useState('all');


  // Notifications
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  // Bind authentication and role to the current session.
  useEffect(() => {
    let active = true;
    let generation = 0;

    const { data } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          setAuthMode('reset');
          setRecoveryReady(true);
          setPassword('');
          setConfirmPassword('');
        }
        if (!active) return;

        const current = ++generation;
        const nextUser = session?.user || null;

        setUser(nextUser);

        if (!nextUser) {
          setIssues([]);
          setIssuesError('');
          setIssuesLoading(true);
          setAiAssessment(null);
          setAiModalOpen(false);
          setSignedPhoto(null);
          setReportDescription('');
          setNewTitle('');
          setPhotoFile(null);
          setPhotoPreview(null);
          setSelectedCategory(null);
          setPendingLocation(null);
          setViewMode('all');
          setTimeline([]);
          setComments([]);
          setRoleProfile(null);
          setSelected(null);
          setIsReporting(false);
          setNotifications([]);
          setStaffMembers([]);
          setLoading(false);
          return;
        }

        setLoading(true);

        setTimeout(async () => {
          try {
            const { data: profile, error } = await supabase
              .from('profiles')
              .select('role')
              .eq('id', nextUser.id)
              .maybeSingle();

            if (!active || current !== generation) return;

            setRoleProfile({
              userId: nextUser.id,
              role: error
                ? 'citizen'
                : profile?.role || 'citizen',
            });
          } catch {
            if (!active || current !== generation) return;

            setRoleProfile({
              userId: nextUser.id,
              role: 'citizen',
            });
          } finally {
            if (active && current === generation) {
              setLoading(false);
            }
          }
        }, 0);
      }
    );

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Fetch notifications and subscribe to real-time
  useEffect(() => {
    if (!user) return;

    const fetchNotifications = async () => {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);
      setNotifications(data || []);
    };

    fetchNotifications();

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, (payload) => {
        setNotifications((prev) => [payload.new, ...prev]);
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [user]);

  // Fetch staff members if admin
  useEffect(() => {
    if (userRole !== 'admin' && userRole !== 'staff') return;

    const fetchStaff = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, email, department')
        .in('role', ['staff', 'admin']);
      setStaffMembers(data || []);
    };

    fetchStaff();
  }, [userRole]);

  // Retrieve only records authorised by Supabase RLS.
  useEffect(() => {
    if (!user) return;

    let active = true;
    let request = 0;

    const fetchIssues = async () => {
      const current = ++request;
      setIssuesLoading(true);
      setIssuesError('');

      let query = supabase.from('issues').select('*');

      if (filterCategory !== 'all') {
        query = query.eq('category', filterCategory);
      }

      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }

      if (['admin', 'staff'].includes(userRole)) {
        if (filterAssignedStaff !== 'all') {
          query = query.eq(
            'assigned_staff_id',
            filterAssignedStaff
          );
        }

        if (['7days', '30days'].includes(filterDateRange)) {
          const date = new Date();
          date.setDate(
            date.getDate() -
            (filterDateRange === '7days' ? 7 : 30)
          );

          query = query.gte(
            'created_at',
            date.toISOString()
          );
        }
      }

      try {
        const { data, error } = await query.order(
          'created_at',
          { ascending: false }
        );

        if (!active || current !== request) return;

        if (error) throw error;

        setIssues(data || []);

        setSelected(previous => previous
          ? (data || []).find(i => i.id === previous.id) || null
          : null
        );
      } catch {
        if (!active || current !== request) return;

        setIssuesError(
          'Unable to load reports. Please refresh and try again.'
        );
      } finally {
        if (active && current === request) {
          setIssuesLoading(false);
        }
      }
    };

    fetchIssues();

    const channel = supabase
      .channel(`issues-changes-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'issues'
        },
        fetchIssues
      )
      .subscribe(status => {
        if (status === 'SUBSCRIBED' && active) {
          fetchIssues();
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [
    user,
    userRole,
    filterCategory,
    filterStatus,
    filterDateRange,
    filterAssignedStaff
  ]);

  useEffect(() => {
    if (!selected) return;

    const fetchTimeline = async () => {
      const { data } = await supabase
        .from('status_history')
        .select('*')
        .eq('issue_id', selected.id)
        .order('changed_at', { ascending: true });
      if (data) setTimeline(data);
    };

    const fetchComments = async () => {
      const { data } = await supabase
        .from('comments')
        .select('*')
        .eq('issue_id', selected.id)
        .order('created_at', { ascending: true });
      if (data) setComments(data);
    };

    fetchTimeline();
    fetchComments();

    const channel = supabase
      .channel(`comments-${selected.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments', filter: `issue_id=eq.${selected.id}` }, (payload) => {
        setComments((prev) => [...prev, payload.new]);
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [selected]);

  useEffect(() => {
    let active = true;

    const loadPrivatePhoto = async () => {
      if (!selected?.photo_url || !user) return;

      let path = selected.photo_url;

      if (path.startsWith('http')) {
        try {
          const url = new URL(path);
          const prefix = '/storage/v1/object/public/issue-photos/';
          if (!url.pathname.startsWith(prefix)) return;
          path = decodeURIComponent(
            url.pathname.slice(prefix.length)
          );
        } catch {
          return;
        }
      }

      if (!path.startsWith(selected.id + '/')) return;

      const { data, error } = await supabase.storage
        .from('issue-photos')
        .createSignedUrl(path, 300);

      if (active && !error && data?.signedUrl) {
        setSignedPhoto({
          issueId: selected.id,
          userId: user.id,
          path: selected.photo_url,
          url: data.signedUrl,
        });
      }
    };

    loadPrivatePhoto();

    return () => {
      active = false;
    };
  }, [selected?.id, selected?.photo_url, user]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    setAuthBusy(true);

    try {
      if (authMode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: window.location.origin + '/?recovery=1',
          }
        );

        if (error) throw error;

        setAuthNotice(
          'If an account exists for this email, a reset link has been sent.'
        );

      } else if (authMode === 'reset') {
        if (!recoveryReady || !user) {
          throw new Error('Invalid or expired recovery link.');
        }

        if (password.length < 8) {
          throw new Error('Use at least eight characters.');
        }

        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }

        const { error } = await supabase.auth.updateUser({
          password,
        });

        if (error) throw error;

        const { error: logoutError } =
          await supabase.auth.signOut();

        if (logoutError) throw logoutError;

        window.history.replaceState({}, '', '/');
        setRecoveryReady(false);
        setAuthMode('login');
        setPassword('');
        setConfirmPassword('');
        setAuthNotice(
          'Password updated. Sign in with your new password.'
        );

      } else if (authMode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;

      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        setAuthNotice('Check your email to confirm your account.');
      }

    } catch (err) {
      setAuthError(err.message || 'Something went wrong.');
    } finally {
      setAuthBusy(false);
    }
  };

  const changeAuthMode = async (mode) => {
    if (authMode === 'reset') {
      const { error } = await supabase.auth.signOut();

      if (error) {
        setAuthError('Could not end the recovery session.');
        return;
      }

      window.history.replaceState({}, '', '/');
      setRecoveryReady(false);
    }

    setAuthMode(mode);
    setAuthError('');
    setAuthNotice('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        window.alert('Please select a JPG, PNG or WebP image.');
        e.target.value = '';
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        window.alert('Please select an image smaller than 5 MB.');
        e.target.value = '';
        return;
      }

      setAiAssessment(null);
      setAiError('');
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onload = (event) => setPhotoPreview(event.target?.result);
      reader.readAsDataURL(file);
    }
  };

  const uploadPhoto = async (issueId) => {
    if (!photoFile) return null;

    setUploadingPhoto(true);
    const fileExt = photoFile.name.split('.').pop();
    const filePath = `${issueId}/${Date.now()}.${fileExt}`;

    const { error } = await supabase.storage.from('issue-photos').upload(filePath, photoFile);
    setUploadingPhoto(false);

    if (error) {
      console.error('Photo upload error:', error);
      return null;
    }

    return filePath;
  };

  const handleMapClick = (location) => {
    if (!isReporting || !selectedCategory) return;
    setPendingLocation(location);
  };

  const handleStartReport = () => {
    setReportLocality('');
    setReportDescription('');
    setAiAssessment(null);
    setAiError('');

    setSelected(null);
    setIsReporting(true);
    setSelectedCategory(null);
    setPendingLocation(null);
    setNewTitle('');
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const handleSelectCategory = (categoryId) => {
    setSelectedCategory(categoryId);
  };

  const handleCancelReport = () => {
    setReportDescription('');
    setAiAssessment(null);
    setAiError('');

    setIsReporting(false);
    setSelectedCategory(null);
    setPendingLocation(null);
    setNewTitle('');
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const handleAnalyzeReport = async () => {
    const description = reportDescription.trim();

    if (description.length < 5) {
      setAiError('Please provide a description of the issue.');
      return;
    }

    setAiLoading(true);
    setAiError('');
    setAiAssessment(null);

    try {
      const image = await prepareReportImage(photoFile);

      const { data, error } = await supabase.functions.invoke(
        'analyze-report',
        {
          body: {
            description,
            ...(image ? { image } : {}),
          },
        }
      );

      if (error || !data?.success) {
        let details = data;

        if (error?.context instanceof Response) {
          try {
            details = await error.context.clone().json();
          } catch {
            details = null;
          }
        }

        console.error('AI assessment failed:', {
          message: error?.message,
          status: error?.context?.status,
          response: details,
        });

        throw new Error('AI analysis is temporarily unavailable.');
      }

      setAiAssessment(data);
      setAiModalOpen(true);
    } catch {
      setAiError(
        'Automated assessment is temporarily unavailable. You can still submit your report and photograph for human review.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (aiModalOpen || aiLoading || uploadingPhoto) return;
    if (!newTitle.trim() || !pendingLocation ||
        !selectedCategory || !LOCALITIES.includes(reportLocality)) {
      setAiError('Please complete the title, category and report location before submitting.');
      return;
    }



    if (submittingRef.current) return;

    submittingRef.current = true;
    setSubmittingReport(true);

    try {
    const { data: issueData, error: issueError } = await supabase
      .from('issues')
      .insert({
        title: newTitle.trim(),
        description: reportDescription.trim() || newTitle.trim(),
        category: selectedCategory,
        city: reportLocality,
        lat: pendingLocation.lat,
        lng: pendingLocation.lng,
        status: 'open',
        user_id: user.id,
      })
      .select()
      .single();

    if (issueError) {
      console.error('Error submitting issue:', issueError);
      setAiError('Your report could not be submitted. Please try again.');
      return;
    }

    if (photoFile) {
      const photoUrl = await uploadPhoto(issueData.id);
      if (photoUrl) {
        const { error: photoError } = await supabase
          .from('issues')
          .update({ photo_url: photoUrl })
          .eq('id', issueData.id);

        if (!photoError) {
          issueData.photo_url = photoUrl;
        } else {
          window.alert('Report saved, but the photo could not be linked.');
        }
      }
    }

    await supabase.from('status_history').insert({
      issue_id: issueData.id,
      status: 'open',
    });

    if (aiAssessment?.success) {
      try {
        const { data, error } = await supabase.functions.invoke(
          'persist-assessment',
          {
            body: { issue_id: issueData.id },
          }
        );

        if (error || !data?.success) {
          throw new Error('Assessment could not be saved');
        }
      } catch {
        window.alert(
          'Your report was saved, but the AI assessment could not be stored. Staff can review the report manually.'
        );
      }
    }

    setReportDescription('');
    setAiAssessment(null);
    setAiError('');

    setIssues(previous => [
      issueData,
      ...previous.filter(issue => issue.id !== issueData.id)
    ]);

    setSelected(issueData);
    setIsReporting(false);
    setSelectedCategory(null);
    setPendingLocation(null);
    setNewTitle('');
    setPhotoFile(null);
    setPhotoPreview(null);
    } catch {
      setAiError(
        'Unable to complete submission. Check My Issues before retrying.'
      );
    } finally {
      submittingRef.current = false;
      setSubmittingReport(false);
    }

  };

  const handleStatusChange = async (newStatus) => {
    if (!['staff', 'admin'].includes(userRole)) return;
    if (!selected) return;

    await supabase.from('issues').update({ status: newStatus }).eq('id', selected.id);
    await supabase.from('status_history').insert({ issue_id: selected.id, status: newStatus });

    const updated = { ...selected, status: newStatus };
    setSelected(updated);
    setIssues((prev) => prev.map((i) => (i.id === selected.id ? updated : i)));

    const { data } = await supabase
      .from('status_history')
      .select('*')
      .eq('issue_id', selected.id)
      .order('changed_at', { ascending: true });
    if (data) setTimeline(data);
  };

  const handleAssignStaff = async (staffId) => {
    if (!selected) return;

    await supabase.from('issues').update({ assigned_staff_id: staffId }).eq('id', selected.id);

    // Create notification for assigned staff
    if (staffId) {
      await supabase.from('notifications').insert({
        user_id: staffId,
        issue_id: selected.id,
        type: 'assigned',
        title: 'New Issue Assigned',
        message: `Issue "${selected.title}" has been assigned to you`,
      });
    }

    const updated = { ...selected, assigned_staff_id: staffId };
    setSelected(updated);
    setIssues((prev) => prev.map((i) => (i.id === selected.id ? updated : i)));
  };

  const handleVote = async (issueId, voteType) => {
    if (votedIssues.has(issueId)) return;

    await supabase.from('votes').insert({
      issue_id: issueId,
      voter_fingerprint: user.id,
      vote_type: voteType,
    });

    setVotedIssues((prev) => new Set([...prev, issueId]));
    setIssues((prev) =>
      prev.map((i) => {
        if (i.id === issueId) {
          return {
            ...i,
            votes_up: (i.votes_up || 0) + (voteType === 'up' ? 1 : 0),
            votes_down: (i.votes_down || 0) + (voteType === 'down' ? 1 : 0),
          };
        }
        return i;
      })
    );

    if (selected?.id === issueId) {
      setSelected((prev) => ({
        ...prev,
        votes_up: (prev.votes_up || 0) + (voteType === 'up' ? 1 : 0),
        votes_down: (prev.votes_down || 0) + (voteType === 'down' ? 1 : 0),
      }));
    }
  };

  const handleSubmitComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !selected) return;

    await supabase.from('comments').insert({
      issue_id: selected.id,
      body: newComment.trim(),
    });

    setNewComment('');
  };

  const markNotificationAsRead = async (notificationId) => {
    await supabase.from('notifications').update({ read: true }).eq('id', notificationId);
    setNotifications((prev) => prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)));
  };


  if (loading) return <div className="app"><p>Loading...</p></div>;

  if (!user || authMode === 'reset') {
    return (
      <div className="auth-container">

        <div className="auth-intro">
          <div className="auth-region">
            CROSS RIVER STATE, NIGERIA
          </div>

          <h2>
            Better communities<br />
            begin with your voice.
          </h2>

          <p>
            Report local infrastructure problems, amplify
            community concerns and track how they are resolved.
          </p>

          <div className="auth-features">
            <span>Report concerns</span>
            <span>Track progress</span>
            <span>Build safer communities</span>
          </div>
        </div>

        <div className="auth-box">
          <div className="auth-brand">PulseCity</div>
          <p className="auth-subtitle">
            Report and track community issues.
          </p>

          <h2 className="auth-form-title">
            {authMode === 'forgot' ? 'Reset your password' :
              authMode === 'reset' ? 'Create a new password' :
              authMode === 'signup' ? 'Create your account' :
              'Welcome back'}
          </h2>

          <form onSubmit={handleAuth}>
            {authMode !== 'reset' && (
              <label className="auth-field">
                Email address
                <input
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </label>
            )}

            {authMode !== 'forgot' && (
              <label className="auth-field">
                {authMode === 'reset' ? 'New password' : 'Password'}
                <input
                  type="password"
                  placeholder="Enter password"
                  autoComplete={
                    authMode === 'login'
                      ? 'current-password'
                      : 'new-password'
                  }
                  minLength={authMode === 'login' ? undefined : 8}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
              </label>
            )}

            {authMode === 'reset' && (
              <label className="auth-field">
                Confirm password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                />
              </label>
            )}

            {authMode === 'login' && (
              <button
                className="link-btn forgot-link"
                type="button"
                onClick={() => changeAuthMode('forgot')}
              >
                Forgot password?
              </button>
            )}

            {authMode === 'reset' && !recoveryReady && (
              <p className="auth-error" role="alert">
                This recovery link is invalid or expired.
                Request a new reset link.
              </p>
            )}

            <button
              type="submit"
              disabled={
                authBusy ||
                (authMode === 'reset' && !recoveryReady)
              }
            >
              {authBusy ? 'Please wait...' :
                authMode === 'forgot' ? 'Send reset link' :
                authMode === 'reset' ? 'Update password' :
                authMode === 'signup' ? 'Create account' :
                'Sign in'}
            </button>
          </form>

          {authError && (
            <p className="auth-error" role="alert">
              {authError}
            </p>
          )}

          {authNotice && (
            <p className="auth-notice" role="status">
              {authNotice}
            </p>
          )}

          <div className="auth-toggle">
            {authMode === 'login' && "New to PulseCity? "}
            {authMode === 'signup' && 'Already have an account? '}

            <button
              type="button"
              className="link-btn"
              onClick={() => changeAuthMode(
                authMode === 'login' ? 'signup' : 'login'
              )}
            >
              {authMode === 'login'
                ? 'Create account'
                : 'Back to sign in'}
            </button>
          </div>

          <div className="auth-footer">
            Community powered. Human verified.
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="app">
        <div className="map-area">
        <div className="city-switcher">
          <span className="region-indicator" />
          <strong>Cross River State</strong>
        </div>

        <MapView
          center={REGION_CENTER}
          zoom={7.5}
          issues={issues.filter(isRegionalIssue)}
          getColor={getPinColor}
          onSelect={setSelected}
          onMapClick={handleMapClick}
          pendingLocation={pendingLocation}
        />
          <details className="map-legend" aria-label="Map legend"><summary>Map legend</summary>
            {CATEGORIES.map((cat) => (
              <div key={cat.id} className="legend-item">
                <span className="legend-dot" style={{ background: cat.color }} />
                {cat.label}
              </div>
            ))}
          </details>
        </div>

        <div className="sidebar">

          <div className="sidebar-header">
            <div>
              <h1>PulseCity</h1>
              <p>{userRole === 'admin'
                ? 'Administrator workspace'
                : userRole === 'staff'
                  ? 'Response officer workspace'
                  : 'Report & track issues'}</p>
            </div>
            <div className="header-actions">
              {(userRole === 'admin' || userRole === 'staff') && (
                <button className="notification-btn" onClick={() => setShowNotifications(!showNotifications)}>
                  🔔
                  {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
                </button>
              )}
              <button className="logout-btn" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </div>

          {/* Notifications Dropdown */}
          {showNotifications && (userRole === 'admin' || userRole === 'staff') && (
            <div className="notifications-dropdown">
              <h4>Notifications</h4>
              {notifications.length === 0 ? (
                <p className="no-notifications">No notifications yet</p>
              ) : (
                <div className="notifications-list">
                  {notifications.map((notif) => (
                    <div key={notif.id} className={`notification-item ${notif.read ? 'read' : 'unread'}`} onClick={() => markNotificationAsRead(notif.id)}>
                      <p className="notif-title">{notif.title}</p>
                      <p className="notif-message">{notif.message}</p>
                      <span className="notif-time">
                        {new Date(notif.created_at).toLocaleDateString()} {new Date(notif.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Admin Dashboard */}
          {(userRole === 'admin' || userRole === 'staff') && !isReporting && !selected && (
            <div className="admin-dashboard">


              <CityAnalytics
                issues={issues}
                categories={CATEGORIES}
                city="Cross River State"
              />

              <details className="pc-workspace">
                <summary>Risk review queue</summary>
                <RiskReviewQueue />
              </details>

              <details className="pc-workspace">
                <summary>Response coordination</summary>
                <ResponseCoordination />
              </details>

              <div className="filter-section">
                <h4>Filters</h4>

                <label>Category:</label>
                <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                  <option value="all">All Categories</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.emoji} {cat.label}
                    </option>
                  ))}
                </select>

                <label>Status:</label>
                <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                  <option value="all">All Statuses</option>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>

                <label>Date Range:</label>
                <select value={filterDateRange} onChange={(e) => setFilterDateRange(e.target.value)}>
                  <option value="all">All Time</option>
                  <option value="7days">Last 7 Days</option>
                  <option value="30days">Last 30 Days</option>
                </select>

                <label>Assigned Staff:</label>
                <select value={filterAssignedStaff} onChange={(e) => setFilterAssignedStaff(e.target.value)}>
                  <option value="all">All (Assigned & Unassigned)</option>
                  <option value="null">Unassigned</option>
                  {staffMembers.map((staff) => (
                    <option key={staff.id} value={staff.id}>
                      {staff.email}
                    </option>
                  ))}
                </select>
              </div>

              <p className="issue-count">Total: {issues.filter(isRegionalIssue).length} issues</p>
            </div>
          )}

        {userRole === 'citizen' && !isReporting && !selected && (
            <>
              <div className="view-tabs">
                <button
                  className={`tab ${viewMode === 'all' ? 'active' : ''}`}
                  onClick={() => setViewMode('all')}
                >
                  All Issues
                </button>
                <button
                  className={`tab ${viewMode === 'my-issues' ? 'active' : ''}`}
                  onClick={() => setViewMode('my-issues')}
                >
                  My Issues
                </button>
              </div>
              <button onClick={handleStartReport}>+ Report an Issue</button>
            </>
          )}

          {isReporting && (
            <div className="report-form">
              {!selectedCategory && (
                <>
                  <p className="report-instructions">Choose a category for this issue.</p>
                  <div className="category-grid">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        className="category-btn"
                        onClick={() => handleSelectCategory(cat.id)}
                      >
                        <span className="category-emoji">{cat.emoji}</span>
                        <span className="category-label">{cat.label}</span>
                      </button>
                    ))}
                  </div>
                  <button className="secondary" onClick={handleCancelReport}>
                    Cancel
                  </button>
                </>
              )}

              {selectedCategory && !pendingLocation && (
                <>
                  <p className="report-instructions">
                    Category: {getCategory(selectedCategory)?.emoji} {getCategory(selectedCategory)?.label}
                    <br />
                    Click anywhere on the map to drop a pin for the issue location.
                  </p>
                  <button className="secondary" onClick={handleCancelReport}>
                    Cancel
                  </button>
                </>
              )}

              {selectedCategory && pendingLocation && (
                <form onSubmit={handleSubmitReport}>
                  <p className="report-instructions">
                    Category: {getCategory(selectedCategory)?.emoji} {getCategory(selectedCategory)?.label}
                    <br />
                    Pin dropped. Describe the issue below.
                  </p>

                  <label className="report-locality">
                    Report category
                    <select
                      required
                      value={selectedCategory}
                      onChange={e => setSelectedCategory(e.target.value)}
                    >
                      {CATEGORIES.map(category => (
                        <option key={category.id} value={category.id}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="report-locality">
                    Report locality
                    <select
                      required
                      value={reportLocality}
                      onChange={e => setReportLocality(e.target.value)}
                    >
                      <option value="">Choose your locality</option>
                      {LOCALITIES.map(locality => (
                        <option key={locality} value={locality}>
                          {locality === 'Calabar'
                            ? 'Calabar (Municipal / South)'
                            : locality}
                        </option>
                      ))}
                    </select>
                  </label>

                  <input
                    type="text"
                    placeholder="e.g. Blocked drainage near market"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    autoFocus
                  />

                  <label style={{ display: 'block', marginTop: 12 }}>
                    Describe what happened
                  </label>

                  <textarea
                    value={reportDescription}
                    onChange={(e) => {
                      setReportDescription(e.target.value);
                      setAiAssessment(null);
                      setAiError('');
                    }}
                    placeholder="Describe the issue, when it started and who or what is affected."
                    rows={5}
                    maxLength={3000}
                    disabled={aiLoading}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: 12,
                      border: '1px solid #cbd5e1',
                      borderRadius: 8,
                      fontFamily: 'inherit',
                      fontSize: 14,
                      resize: 'vertical',
                      margin: '8px 0 12px',
                    }}
                  />

                  <div className="photo-upload">
                    <label>
                      📷 Attach Photo (optional)
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoSelect} />
                    </label>
                    {photoPreview && <img src={photoPreview} alt="preview" className="photo-preview" />}
                  </div>

                  <button
                    type="button"
                    className="ai-action"
                    onClick={handleAnalyzeReport}
                    disabled={aiLoading || reportDescription.trim().length < 5}
                    style={{ width: '100%', marginTop: 12 }}
                  >
                    {aiLoading ? 'Analysing your report...' : 'Improve with AI'}
                  </button>

                  {aiError && (
                    <p role="alert" style={{
                      fontSize: 13,
                      color: '#b45309',
                    }}>
                      {aiError}
                    </p>
                  )}

                  <AIReportAssessment
                    result={aiModalOpen ? aiAssessment : null}
                    categories={CATEGORIES}
                    currentCategory={selectedCategory}
                    originalDescription={reportDescription}
                    onApply={({ title, category, description }) => {
                      setNewTitle(title);
                      setSelectedCategory(category);
                      setReportDescription(description.slice(0, 3000));
                      setAiModalOpen(false);
                    }}
                    onDismiss={() => {
                      setAiModalOpen(false);
                      setAiAssessment(null);
                    }}
                  />

                  <div className="report-form-actions">
                    <button type="submit" disabled={submittingReport || uploadingPhoto || aiLoading || aiModalOpen}>
                      {submittingReport ? 'Submitting...' : 'Submit report'}
                    </button>
                    <button type="button" className="secondary" onClick={handleCancelReport}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {selected ? (
            <div className="issue-card">
              {selected && user && selected.user_id === user.id && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={async () => {
                    setAiLoading(true);

                    try {
                      const { data, error } =
                        await supabase.functions.invoke(
                          'persist-assessment',
                          {
                            body: { issue_id: selected.id },
                          }
                        );

                      if (error || !data?.success) {
                        console.error('Persistence failed:', error, data);
                        throw new Error('Assessment unavailable');
                      }

                      window.alert(
                        'AI assessment successfully stored.'
                      );
                    } catch {
                      window.alert(
                        'Assessment retry failed. Your report remains saved.'
                      );
                    } finally {
                      setAiLoading(false);
                    }
                  }}
                >
                  {aiLoading
                    ? 'Saving AI assessment...'
                    : 'Retry AI Assessment'}
                </button>
              )}
              <h3>{getCategory(selected.category)?.emoji} {selected.title}</h3>

              <p className="pc-report-location">
                📍 {selected.city
                  ? `${selected.city}, Cross River State`
                  : 'Locality not specified'}
              </p>

              {selected.description && (
                <div className="pc-report-description">
                  <h4>Description</h4>
                  <p>{selected.description}</p>
                </div>
              )}

              <p className="issue-owner">
                {selected.user_id === user.id ? '(Your report)' : `(Citizen report)`}
              </p>

              {selected.photo_url &&
                signedPhoto?.issueId === selected.id &&
                signedPhoto?.userId === user.id &&
                signedPhoto?.path === selected.photo_url && (
                  <img
                    src={signedPhoto.url}
                    alt="Reported community issue"
                    className="issue-photo"
                  />
              )}

              {(userRole === 'admin' || userRole === 'staff') && (
                <div className="assign-section">
                  <label>Assign to Staff:</label>
                  <select value={selected.assigned_staff_id || 'none'} onChange={(e) => handleAssignStaff(e.target.value === 'none' ? null : e.target.value)}>
                    <option value="none">Unassigned</option>
                    {staffMembers.map((staff) => (
                      <option key={staff.id} value={staff.id}>
                        {staff.email}
                      </option>
                    ))}
                  </select>
                  {selected.assigned_staff_id && (
                    <p className="assigned-text">
                      ✅ Assigned to: {staffMembers.find((s) => s.id === selected.assigned_staff_id)?.email}
                    </p>
                  )}
                </div>
              )}

              {(userRole === 'admin' || userRole === 'staff') && (
                <>
                  <IncidentCorrelation
                    key={selected.id}
                    primary={selected}
                  />
                  <RiskReviewQueue />
                  <ResponseCoordination />
                </>
              )}

              <div className="status-section">
                <label>Status:</label>
                <select disabled={!['staff', 'admin'].includes(userRole)} value={selected.status} onChange={(e) => handleStatusChange(e.target.value)} className="status-select">
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="vote-section">
                <button
                  className={`vote-btn ${votedIssues.has(selected.id) ? 'disabled' : ''}`}
                  onClick={() => handleVote(selected.id, 'up')}
                  disabled={votedIssues.has(selected.id)}
                >
                  👍 {selected.votes_up ?? 0}
                </button>
                <button
                  className={`vote-btn ${votedIssues.has(selected.id) ? 'disabled' : ''}`}
                  onClick={() => handleVote(selected.id, 'down')}
                  disabled={votedIssues.has(selected.id)}
                >
                  👎 {selected.votes_down ?? 0}
                </button>
              </div>

              {timeline.length > 0 && (
                <div className="timeline">
                  <h4>Timeline</h4>
                  {timeline.map((entry, idx) => (
                    <div key={idx} className="timeline-entry">
                      <div className="timeline-dot"></div>
                      <div className="timeline-content">
                        <span className="timeline-status">{STATUS_LABELS[entry.status]}</span>
                        <span className="timeline-date">
                          {new Date(entry.changed_at).toLocaleDateString()} {new Date(entry.changed_at).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="comments-section">
                <h4>Discussion</h4>
                <div className="comments-list">
                  {comments.length === 0 ? (
                    <p className="no-comments">No comments yet. Be the first!</p>
                  ) : (
                    comments.map((comment) => (
                      <div key={comment.id} className="comment">
                        <p className="comment-body">{comment.body}</p>
                        <span className="comment-date">
                          {new Date(comment.created_at).toLocaleDateString()} {new Date(comment.created_at).toLocaleTimeString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleSubmitComment} className="comment-form">
                  <input
                    type="text"
                    placeholder="Add a comment..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                  />
                  <button type="submit">Comment</button>
                </form>
              </div>

              <button onClick={() => setSelected(null)}>Close</button>
            </div>
          ) : (
            !isReporting && (
              <div className="issues-list">
                <h3>Issues</h3>
                {issuesLoading && (
                  <p role="status">Loading reports...</p>
                )}
                {issuesError && (
                  <p role="alert">{issuesError}</p>
                )}

                {(() => {
                  const cityIssues = issues.filter(issue =>
                    isRegionalIssue(issue) ||
                    issue.user_id === user.id
                  );

                  const filteredIssues = viewMode === 'my-issues'
                    ? cityIssues.filter(i => i.user_id === user.id)
                    : cityIssues;
                  return filteredIssues.length === 0 ? (
                    <p className="no-issues">No issues yet.</p>
                  ) : (
                    filteredIssues.map((issue) => (
                      <div key={issue.id} className="issue-item" onClick={() => setSelected(issue)}>
                        <p>
                          <strong>{getCategory(issue.category)?.emoji} {issue.title}</strong>
                        </p>
                        <p className="pc-report-location">
                          📍 {issue.city || 'Locality not specified'}
                        </p>
                        <p className={`status ${issue.status}`}>{issue.status}</p>
                      </div>
                    ))
                  );
                })()}
              </div>
            )
          )}
        </div>
      </div>
    </>
  );
}
