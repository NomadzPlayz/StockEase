
import { supabase } from './supabase.js';

// Expose Supabase for the main StockEase application
window.stockEaseSupabase = supabase;

let mode = 'login';
let currentUser = null;
let currentRole = null;
let currentStore = null;
let storeSettingsChannel = null;

const $ = (id) => document.getElementById(id);

const message = (text, bad = false) => {
  $('authMessage').textContent = text;
  $('authMessage').style.color = bad ? '#c2414b' : '#16865b';
};

function setMode(next) {
  mode = next;
  $('registerFields').style.display = next === 'register' ? 'block' : 'none';
  $('authTitle').textContent = next === 'register' ? 'Create your account' : 'Welcome back';
  $('authSubtitle').textContent = next === 'register'
    ? 'Choose whether you are the CEO or an employee.'
    : 'Sign in to your StockEase workspace.';
  $('authSubmit').textContent = next === 'register' ? 'Create account' : 'Login';
  $('loginTab').classList.toggle('on', next === 'login');
  $('registerTab').classList.toggle('on', next === 'register');
  $('authPassword').autocomplete = next === 'register' ? 'new-password' : 'current-password';
  updateRoleFields();
  message('');
}

function updateRoleFields() {
  const employee = $('authRole').value === 'employee';
  $('storeNameField').style.display = employee ? 'none' : 'grid';
  $('joinCodeField').style.display = employee ? 'grid' : 'none';
}

function makeJoinCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return [...bytes].map(b => chars[b % chars.length]).join('');
}

async function register() {
  const email = $('authEmail').value.trim();
  const password = $('authPassword').value;
  const name = $('authName').value.trim();
  const role = $('authRole').value;
  const storeName = $('authStore').value.trim();
  const joinCode = $('authJoinCode').value.trim().toUpperCase();

  if (!email || password.length < 6 || !name) {
    return message('Enter your email, name, and a password of at least 6 characters.', true);
  }

  if (role === 'ceo' && !storeName) {
    return message('Enter your business name.', true);
  }

  if (role === 'employee' && !joinCode) {
    return message('Enter the join code provided by your CEO.', true);
  }

  $('authSubmit').disabled = true;

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          store_name: role === 'ceo' ? storeName : 'Employee',
          requested_role: role,
          requested_join_code: role === 'employee' ? joinCode : null
        }
      }
    });

    if (error) throw error;

    if (!data.session) {
      message(
        'Account created. Confirm your email, then log in. If your store is not linked afterward, the registration flow needs to be completed.',
        true
      );
      setMode('login');
      $('authEmail').value = email;
      return;
    }

    currentUser = data.user;

    if (role === 'ceo') {
      const code = makeJoinCode();

      const { data: store, error: storeError } = await supabase
        .from('stores')
        .insert({
          name: storeName,
          owner_id: currentUser.id,
          join_code: code,
          currency: 'IDR'
        })
        .select('id,name,join_code,owner_id,currency')
        .single();

      if (storeError) throw storeError;

      const { error: memberError } = await supabase
        .from('store_members')
        .insert({
          store_id: store.id,
          user_id: currentUser.id,
          role: 'ceo'
        });

      if (memberError) throw memberError;

      alert(`Your store is ready!\n\nEmployee join code: ${code}\n\nShare this code only with your staff.`);
    } else {
      const { error: joinError } = await supabase.rpc(
        'join_store_with_code',
        { p_code: joinCode }
      );

      if (joinError) throw joinError;
    }

    await enterApp(currentUser);

  } catch (err) {
    message(err.message || 'Registration failed.', true);
  } finally {
    $('authSubmit').disabled = false;
  }
}

async function login() {
  const email = $('authEmail').value.trim();
  const password = $('authPassword').value;

  if (!email || !password) {
    return message('Enter your email and password.', true);
  }

  $('authSubmit').disabled = true;

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    await enterApp(data.user);

  } catch (err) {
    message(err.message || 'Login failed.', true);
  } finally {
    $('authSubmit').disabled = false;
  }
}

// Retrieve membership and store separately.
async function enterApp(user) {
  currentUser = user;

  const { data: membership, error: membershipError } = await supabase
    .from('store_members')
    .select('store_id, role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (membershipError) {
    throw new Error(`Membership lookup failed: ${membershipError.message}`);
  }

  if (!membership) {
    throw new Error(
      'No store membership was found for this account. Ask the CEO to check your employee membership.'
    );
  }

  const { data: store, error: storeError } = await supabase
    .from('stores')
    .select('id, name, join_code, owner_id, currency')
    .eq('id', membership.store_id)
    .maybeSingle();

  if (storeError) {
    throw new Error(`Store lookup failed: ${storeError.message}`);
  }

  if (!store) {
    throw new Error(
      'Your membership exists, but the store record is not visible to this account. Check the stores SELECT policy.'
    );
  }

  store.currency = store.currency || 'IDR';

  currentRole = membership.role;
  currentStore = store;

  // Keep the selected display currency synchronized for all members of this store.
  if (storeSettingsChannel) {
    await supabase.removeChannel(storeSettingsChannel);
    storeSettingsChannel = null;
  }
  storeSettingsChannel = supabase
    .channel(`stockease-store-settings-${store.id}`)
    .on('postgres_changes', {
      event: 'UPDATE',
      schema: 'public',
      table: 'stores',
      filter: `id=eq.${store.id}`
    }, (payload) => {
      if (!payload.new || currentStore?.id !== store.id) return;
      currentStore = {
        ...currentStore,
        ...payload.new,
        currency: payload.new.currency || 'IDR'
      };
      window.stockEaseSession = {
        ...window.stockEaseSession,
        store: currentStore
      };
      window.dispatchEvent(new CustomEvent('stockease:store-updated', {
        detail: currentStore
      }));
    })
    .subscribe();

  $('authGate').style.display = 'none';
  document.querySelector('.app').style.display = 'flex';

  const isCEO = currentRole === 'ceo';

  ['profit', 'account', 'employees'].forEach(id => {
    const el = document.querySelector(`[data-page="${id}"]`);
    if (el) el.style.display = isCEO ? '' : 'none';
  });

  const displayName =
    user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';

  $('hello').textContent = `Hello, ${displayName} 👋`;
  $('avatar').textContent = isCEO ? 'CEO' : 'EMP';

  const codeEl = $('storeJoinCode');
  if (codeEl) {
    codeEl.textContent = currentStore.join_code || 'No code available';
  }

  window.stockEaseSession = {
    user,
    role: currentRole,
    store: currentStore
  };

  window.dispatchEvent(new CustomEvent('stockease:ready', {
    detail: window.stockEaseSession
  }));

  showPage('dashboard');

  console.log(
    `StockEase signed in as ${currentRole} · ${currentStore.name}`
  );
}

async function loadEmployees() {
  const tbody = $('employeeRows');
  const msg = $('employeeMessage');

  if (!tbody || !currentStore || currentRole !== 'ceo') return;

  tbody.innerHTML =
    '<tr><td colspan="4" class="empty">Loading employees…</td></tr>';

  msg.style.display = 'none';

  const { data, error } = await supabase
    .from('store_members')
    .select('user_id,role,created_at')
    .eq('store_id', currentStore.id)
    .order('created_at', { ascending: true });

  if (error) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="empty">Could not load team members.</td></tr>';

    msg.textContent =
      `Could not load employees: ${error.message}. Your store_members SELECT policy may currently allow members to see only their own membership.`;

    msg.style.display = 'block';
    return;
  }

  const members = data || [];

  tbody.innerHTML = members.map(member => {
    const isSelf = member.user_id === currentUser.id;

    const joined = member.created_at
      ? new Date(member.created_at).toLocaleDateString()
      : '—';

    return `
      <tr>
        <td>
          <code>${member.user_id}</code>
          ${isSelf ? ' <span class="pill safe">You</span>' : ''}
        </td>
        <td>
          <span class="pill ${member.role === 'ceo' ? 'safe' : 'low'}">
            ${member.role}
          </span>
        </td>
        <td>${joined}</td>
        <td>
          ${member.role === 'employee'
            ? `<button class="mini danger" onclick="window.removeStockEaseEmployee('${member.user_id}')">Remove</button>`
            : '—'}
        </td>
      </tr>
    `;
  }).join('') ||
    '<tr><td colspan="4" class="empty">No team members found.</td></tr>';
}

async function removeEmployee(userId) {
  if (currentRole !== 'ceo' || !currentStore) return;

  if (userId === currentUser.id) {
    return alert('You cannot remove your own CEO account.');
  }

  if (!confirm('Remove this employee from your store? They will lose access to this store.')) {
    return;
  }

  const { error } = await supabase
    .from('store_members')
    .delete()
    .eq('store_id', currentStore.id)
    .eq('user_id', userId)
    .eq('role', 'employee');

  if (error) {
    return alert(`Could not remove employee: ${error.message}`);
  }

  await loadEmployees();
}

function copyJoinCode() {
  const code = currentStore?.join_code;

  if (!code) {
    return alert('No join code is available for this store.');
  }

  navigator.clipboard.writeText(code)
    .then(() => alert('Employee join code copied.'))
    .catch(() => prompt('Copy your employee join code:', code));
}

// Save shared store settings. CEO only.
async function updateStoreSettings({ name, currency }) {
  if (currentRole !== 'ceo' || !currentStore || !currentUser) {
    throw new Error('Only the CEO can update store settings.');
  }

  const nextName = String(name ?? '').trim();
  const nextCurrency = String(currency ?? '').toUpperCase();

  if (!nextName) throw new Error('Store name cannot be empty.');
  if (!['IDR', 'USD'].includes(nextCurrency)) {
    throw new Error('Currency must be IDR or USD.');
  }

  const { data: updatedStore, error } = await supabase
    .from('stores')
    .update({ name: nextName, currency: nextCurrency })
    .eq('id', currentStore.id)
    .eq('owner_id', currentUser.id)
    .select('id,name,join_code,owner_id,currency')
    .single();

  if (error) throw new Error(`Could not save store settings: ${error.message}`);
  if (!updatedStore) throw new Error('Supabase did not return the updated store.');

  currentStore = {
    ...updatedStore,
    currency: updatedStore.currency || 'IDR'
  };

  window.stockEaseSession = {
    ...window.stockEaseSession,
    store: currentStore
  };

  window.dispatchEvent(new CustomEvent('stockease:store-updated', {
    detail: currentStore
  }));

  return currentStore;
}

window.updateStockEaseStoreSettings = updateStoreSettings;

window.loadStockEaseEmployees = loadEmployees;
window.removeStockEaseEmployee = removeEmployee;
window.copyStockEaseJoinCode = copyJoinCode;

async function logout() {
  await supabase.auth.signOut();

  currentUser = null;
  currentRole = null;
  currentStore = null;
  if (storeSettingsChannel) {
    await supabase.removeChannel(storeSettingsChannel);
    storeSettingsChannel = null;
  }

  window.stockEaseSession = null;

  document.querySelector('.app').style.display = 'none';
  $('authGate').style.display = 'block';

  setMode('login');
}

async function init() {
  document.querySelector('.app').style.display = 'none';
  $('authGate').style.display = 'block';

  $('loginTab').onclick = () => setMode('login');
  $('registerTab').onclick = () => setMode('register');
  $('authRole').onchange = updateRoleFields;

  $('authSubmit').onclick = () =>
    mode === 'register' ? register() : login();

  const logoutButton = document.createElement('button');
  logoutButton.className = 'secondary';
  logoutButton.textContent = 'Log out';
  logoutButton.style.marginLeft = '10px';
  logoutButton.onclick = logout;

  $('avatar').parentElement.appendChild(logoutButton);

  const {
    data: { session }
  } = await supabase.auth.getSession();

  if (session?.user) {
    try {
      await enterApp(session.user);
    } catch (err) {
      message(err.message || 'Could not load your store.', true);
    }
  }
}

init();
