(function (username, password) {
  const setNativeValue = (el, val) => {
    if (!el) return;
    const proto = Object.getPrototypeOf(el);
    const desc = Object.getOwnPropertyDescriptor(proto, 'value');
    if (desc && desc.set) desc.set.call(el, val);
    else el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const passInput = document.querySelector('input[type="password"]:not([disabled])');
  if (passInput) setNativeValue(passInput, password);
  if (username) {
    const userInput = document.querySelector(
      'input[type="email"]:not([disabled]), input[name*="user" i]:not([disabled]), input[name*="email" i]:not([disabled]), input[type="text"]:not([disabled])'
    );
    if (userInput) setNativeValue(userInput, username);
  }
});
