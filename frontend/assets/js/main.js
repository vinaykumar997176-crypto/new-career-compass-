document.addEventListener('DOMContentLoaded', () => {
    const apiBase = window.CCA_CONFIG?.API_BASE_URL || '';

    // 1. Dynamic footer year
    const yearEl = document.getElementById('current-year');
    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }

    // 2. Mobile menu toggle
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    const openIcon = document.getElementById('menu-icon-open');
    const closeIcon = document.getElementById('menu-icon-close');
    const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');

    const setMobileMenuState = (isOpen) => {
        if (!mobileMenuBtn || !mobileMenu || !openIcon || !closeIcon) return;
        mobileMenu.classList.toggle('hidden', !isOpen);
        openIcon.classList.toggle('hidden', isOpen);
        closeIcon.classList.toggle('hidden', !isOpen);
        mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
    };

    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener('click', () => {
            const isCurrentlyOpen = !mobileMenu.classList.contains('hidden');
            setMobileMenuState(!isCurrentlyOpen);
        });

        mobileNavLinks.forEach((link) => {
            link.addEventListener('click', () => setMobileMenuState(false));
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !mobileMenu.classList.contains('hidden')) {
                setMobileMenuState(false);
                mobileMenuBtn.focus();
            }
        });
    }

    // 3. Curriculum module filter
    const filterBtns = document.querySelectorAll('.module-filter-btn');
    const curriculumCards = document.querySelectorAll('.curriculum-card');

    filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const selected = btn.getAttribute('data-module');

            filterBtns.forEach((item) => {
                const active = item === btn;
                item.setAttribute('aria-selected', String(active));
                item.classList.toggle('bg-navy-900', active);
                item.classList.toggle('text-white', active);
                item.classList.toggle('shadow-sm', active);
                item.classList.toggle('bg-white', !active);
                item.classList.toggle('text-slate-600', !active);
                item.classList.toggle('border', !active);
                item.classList.toggle('border-slate-200', !active);
            });

            curriculumCards.forEach((card) => {
                const cardId = card.getAttribute('data-module-id');
                const show = selected === 'all' || selected === cardId;
                card.classList.toggle('hidden', !show);
            });
        });
    });

    // 4. Accessible FAQ accordion
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach((item) => {
        const trigger = item.querySelector('.faq-trigger');
        if (!trigger) return;

        trigger.addEventListener('click', () => {
            const isOpen = item.getAttribute('data-open') === 'true';

            faqItems.forEach((other) => {
                other.setAttribute('data-open', 'false');
                const otherTrigger = other.querySelector('.faq-trigger');
                if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
            });

            if (!isOpen) {
                item.setAttribute('data-open', 'true');
                trigger.setAttribute('aria-expanded', 'true');
            }
        });
    });

    // 5. Sync CTA intent with enquiry form select
    const enquiryTypeSelect = document.getElementById('enquiry-type');
    const intentLinks = document.querySelectorAll('[data-enquiry-intent]');
    intentLinks.forEach((link) => {
        link.addEventListener('click', () => {
            const intent = link.getAttribute('data-enquiry-intent');
            if (enquiryTypeSelect && intent) {
                enquiryTypeSelect.value = intent;
            }
        });
    });

    // 6. Enquiry form validation & MongoDB backend submission
    const form = document.getElementById('enquiry-form');
    const submitBtn = document.getElementById('submit-enquiry-btn');
    const submitLabel = document.getElementById('submit-enquiry-label');
    const formAlert = document.getElementById('enquiry-form-error');
    const successBox = document.getElementById('enquiry-success');
    const successRefBadge = document.getElementById('enquiry-ref-badge');
    const successText = document.getElementById('enquiry-success-text');
    const resetBtn = document.getElementById('reset-enquiry-btn');

    let isSubmitting = false;

    const setFieldError = (fieldId, message) => {
        const input = document.getElementById(fieldId);
        const errorEl = document.querySelector(`[data-error-for="${fieldId}"]`);
        if (!input || !errorEl) return;

        if (message) {
            errorEl.textContent = message;
            errorEl.classList.remove('hidden');
            input.classList.add('border-rose-500');
            input.setAttribute('aria-invalid', 'true');
        } else {
            errorEl.textContent = '';
            errorEl.classList.add('hidden');
            input.classList.remove('border-rose-500');
            input.removeAttribute('aria-invalid');
        }
    };

    const setFormAlert = (message) => {
        if (!formAlert) return;
        if (message) {
            formAlert.textContent = message;
            formAlert.classList.remove('hidden');
        } else {
            formAlert.textContent = '';
            formAlert.classList.add('hidden');
        }
    };

    const formFields = ['full-name', 'email', 'phone', 'current-stage', 'enquiry-type', 'goals'];

    if (form && successBox && successText) {
        formFields.forEach((id) => {
            const field = document.getElementById(id);
            if (field) {
                field.addEventListener('input', () => {
                    setFieldError(id, '');
                    setFormAlert('');
                });
                field.addEventListener('change', () => {
                    setFieldError(id, '');
                    setFormAlert('');
                });
            }
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (isSubmitting) return;
            setFormAlert('');

            const fullName = document.getElementById('full-name').value.trim();
            const email = document.getElementById('email').value.trim();
            const phone = document.getElementById('phone').value.trim();
            const currentStage = document.getElementById('current-stage').value;
            const enquiryType = enquiryTypeSelect ? enquiryTypeSelect.value : 'guidance';
            const goals = document.getElementById('goals').value.trim();

            let hasError = false;

            if (fullName.length < 2 || fullName.length > 100) {
                setFieldError('full-name', 'Please enter your full name (2–100 characters).');
                hasError = true;
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
                setFieldError('email', 'Please enter a valid email address.');
                hasError = true;
            }
            const phoneDigits = phone.replace(/\D/g, '');
            if (phoneDigits.length < 8 || phoneDigits.length > 15 || phone.length > 25) {
                setFieldError('phone', 'Please enter a valid phone or WhatsApp number (8–15 digits).');
                hasError = true;
            }
            if (!currentStage) {
                setFieldError('current-stage', 'Please select your current stage.');
                hasError = true;
            }
            if (goals.length > 1000) {
                setFieldError('goals', 'Please keep your message under 1000 characters.');
                hasError = true;
            }

            if (hasError) return;

            isSubmitting = true;
            if (submitBtn) submitBtn.disabled = true;
            if (submitLabel) submitLabel.textContent = 'Submitting...';

            try {
                const response = await fetch(`${apiBase}/api/enquiries`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        fullName,
                        email,
                        phone,
                        currentStage,
                        enquiryType,
                        goals
                    })
                });

                const data = await response.json().catch(() => ({}));

                if (!response.ok || !data.ok) {
                    if (data.errors && typeof data.errors === 'object') {
                        Object.entries(data.errors).forEach(([fieldId, msg]) => {
                            setFieldError(fieldId, msg);
                        });
                    }
                    setFormAlert(data.error || 'Unable to submit your enquiry right now. Please try again.');
                    return;
                }

                const intentLabels = {
                    guidance: 'free 15-minute guidance call request',
                    apply: 'cohort application',
                    brochure: 'syllabus brochure request'
                };

                if (successRefBadge && data.enquiry?.referenceId) {
                    successRefBadge.textContent = `Reference ID: ${data.enquiry.referenceId}`;
                    successRefBadge.classList.remove('hidden');
                    successRefBadge.classList.add('inline-block');
                }

                successText.textContent = `Thank you, ${fullName}! Your ${intentLabels[enquiryType] || 'enquiry'} has been saved to our system. Our team will reach out to you at ${email} within 24 business hours.`;
                form.classList.add('hidden');
                successBox.classList.remove('hidden');
            } catch {
                setFormAlert('Could not connect to the backend server. Ensure the Express server is running and try again.');
            } finally {
                isSubmitting = false;
                if (submitBtn) submitBtn.disabled = false;
                if (submitLabel) submitLabel.textContent = 'Submit Enquiry';
            }
        });
    }

    if (resetBtn && form && successBox) {
        resetBtn.addEventListener('click', () => {
            form.reset();
            formFields.forEach((id) => setFieldError(id, ''));
            setFormAlert('');
            if (successRefBadge) {
                successRefBadge.classList.add('hidden');
                successRefBadge.classList.remove('inline-block');
            }
            form.classList.remove('hidden');
            successBox.classList.add('hidden');
        });
    }

    // 7. Public contact form with server-side email delivery
    const contactForm = document.getElementById('contact-form');
    const contactSubmitBtn = document.getElementById('submit-contact-btn');
    const contactSubmitLabel = document.getElementById('submit-contact-label');
    const contactFormError = document.getElementById('contact-form-error');
    const contactFormSuccess = document.getElementById('contact-form-success');

    if (contactForm && contactSubmitBtn && contactFormError && contactFormSuccess) {
        const contactFieldNames = ['fullName', 'email', 'phone', 'subject', 'message'];
        const contactFields = contactFieldNames
            .map((name) => contactForm.elements.namedItem(name))
            .filter(Boolean);

        contactFields.forEach((field) => {
            field.addEventListener('input', () => field.setCustomValidity(''));
        });

        contactForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!contactForm.reportValidity() || contactSubmitBtn.disabled) return;

            contactFormError.textContent = '';
            contactFormError.classList.add('hidden');
            contactSubmitBtn.disabled = true;
            if (contactSubmitLabel) contactSubmitLabel.textContent = 'Sending...';

            const formData = new FormData(contactForm);
            const contact = Object.fromEntries(formData.entries());

            try {
                const response = await fetch(`${apiBase}/api/contact`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(contact)
                });
                const data = await response.json().catch(() => ({}));

                if (!response.ok || !data.ok) {
                    if (data.errors && typeof data.errors === 'object') {
                        Object.entries(data.errors).forEach(([name, message]) => {
                            const field = contactFieldNames.includes(name)
                                ? contactForm.elements.namedItem(name)
                                : null;
                            if (field && typeof message === 'string') {
                                field.setCustomValidity(message);
                            }
                        });
                        contactForm.reportValidity();
                    }
                    contactFormError.textContent = data.error || 'We could not deliver your message. Please try again or contact us by email or phone.';
                    contactFormError.classList.remove('hidden');
                    return;
                }

                contactForm.classList.add('hidden');
                contactFormSuccess.classList.remove('hidden');
            } catch {
                contactFormError.textContent = 'We could not connect to Career Compass. Please try again or contact us by email or phone.';
                contactFormError.classList.remove('hidden');
            } finally {
                contactSubmitBtn.disabled = false;
                if (contactSubmitLabel) contactSubmitLabel.textContent = 'Send Message';
            }
        });
    }
});
