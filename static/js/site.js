/* ToughBred site script: mobile menu + form validation. No dependencies. */
(function () {
  "use strict";

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector(".nav__toggle");
  var panel = document.getElementById("nav-panel");
  var desktop = window.matchMedia("(min-width: 64em)");

  function setOpen(open) {
    toggle.setAttribute("aria-expanded", String(open));
  }
  if (toggle && panel) {
    setOpen(false);
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });
    desktop.addEventListener("change", function () { setOpen(false); });
  }

  /* ---------- Forms ---------- */
  function fieldError(input) {
    return document.getElementById(input.id + "-err");
  }

  function validate(input) {
    var err = fieldError(input);
    if (!err) return true;
    var ok = input.checkValidity();
    input.setAttribute("aria-invalid", ok ? "false" : "true");
    err.hidden = ok;
    err.textContent = ok ? "" : err.getAttribute("data-msg");
    return ok;
  }

  Array.prototype.forEach.call(document.querySelectorAll("form[data-validate]"), function (form) {
    form.setAttribute("novalidate", "");
    var inputs = form.querySelectorAll(".field__input");
    var ok = form.querySelector(".form__status--ok");
    var bad = form.querySelector(".form__status--err");
    var submit = form.querySelector("[type=submit]");
    var touched = false;
    var stamp = form.querySelector("[name=_t]");
    if (stamp) stamp.value = String(Date.now()); // spam guard: relay rejects instant submissions

    Array.prototype.forEach.call(inputs, function (input) {
      // Validate on leaving a field only after the first submit attempt, then live.
      input.addEventListener("blur", function () { if (touched) validate(input); });
      input.addEventListener("input", function () { if (touched && input.getAttribute("aria-invalid") === "true") validate(input); });
      input.addEventListener("change", function () { if (touched) validate(input); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      touched = true;
      var firstBad = null;
      Array.prototype.forEach.call(inputs, function (input) {
        if (!validate(input) && !firstBad) firstBad = input;
      });
      if (firstBad) { firstBad.focus(); return; }

      ok.hidden = true; bad.hidden = true;
      submit.disabled = true;
      submit.setAttribute("aria-busy", "true");

      fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        .then(function (res) {
          if (!res.ok) throw new Error(res.status);
          form.reset();
          if (stamp) stamp.value = String(Date.now());
          touched = false;
          ok.hidden = false;
          ok.focus();
        })
        .catch(function () {
          bad.hidden = false;
          bad.focus();
        })
        .finally(function () {
          submit.disabled = false;
          submit.removeAttribute("aria-busy");
        });
    });
  });
})();
