const Enquiry = require('../models/Enquiry');
const { STATUSES } = require('../models/Enquiry');

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function createEnquiry(req, res, next) {
    try {
        const data = req.validatedEnquiry;

        // Prevent accidental duplicate submissions within 60 seconds
        const sixtySecondsAgo = new Date(Date.now() - 60 * 1000);
        const recentDuplicate = await Enquiry.findOne({
            email: data.email,
            enquiryType: data.enquiryType,
            currentStage: data.currentStage,
            submittedAt: { $gte: sixtySecondsAgo }
        }).lean();

        if (recentDuplicate) {
            return res.status(409).json({
                ok: false,
                error: `Your enquiry (${recentDuplicate.referenceId}) was already submitted a moment ago.`
            });
        }

        const enquiry = await Enquiry.create({
            ...data,
            submittedAt: new Date()
        });

        return res.status(201).json({
            ok: true,
            message: 'Your enquiry has been saved successfully.',
            enquiry: {
                id: enquiry._id,
                referenceId: enquiry.referenceId,
                fullName: enquiry.fullName,
                email: enquiry.email,
                enquiryType: enquiry.enquiryType,
                status: enquiry.status,
                submittedAt: enquiry.submittedAt
            }
        });
    } catch (err) {
        return next(err);
    }
}

async function getEnquiries(req, res, next) {
    try {
        const { search = '', status = 'all' } = req.query;
        const filter = {};

        if (typeof status === 'string' && status.trim() !== '' && status.trim() !== 'all') {
            const normalizedStatus = status.trim();
            if (!STATUSES.includes(normalizedStatus)) {
                return res.status(400).json({
                    ok: false,
                    error: 'Status filter must be one of: all, pending, contacted, enrolled.'
                });
            }
            filter.status = normalizedStatus;
        }

        if (typeof search === 'string' && search.trim().length > 0) {
            const pattern = new RegExp(escapeRegex(search.trim().slice(0, 100)), 'i');
            filter.$or = [
                { fullName: pattern },
                { email: pattern },
                { phone: pattern },
                { referenceId: pattern }
            ];
        }

        const [enquiries, groupedStats] = await Promise.all([
            Enquiry.find(filter).sort({ submittedAt: -1 }).lean(),
            Enquiry.aggregate([
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ])
        ]);

        const stats = { total: 0, pending: 0, contacted: 0, enrolled: 0 };
        for (const item of groupedStats) {
            if (item._id && Object.prototype.hasOwnProperty.call(stats, item._id)) {
                stats[item._id] = item.count;
            }
            stats.total += item.count;
        }

        return res.status(200).json({
            ok: true,
            stats,
            count: enquiries.length,
            enquiries
        });
    } catch (err) {
        return next(err);
    }
}

async function getEnquiryById(req, res, next) {
    try {
        const enquiry = await Enquiry.findById(req.params.id).lean();
        if (!enquiry) {
            return res.status(404).json({ ok: false, error: 'Enquiry not found.' });
        }
        return res.status(200).json({ ok: true, enquiry });
    } catch (err) {
        return next(err);
    }
}

async function updateEnquiry(req, res, next) {
    try {
        const enquiry = await Enquiry.findByIdAndUpdate(
            req.params.id,
            { $set: req.validatedUpdate },
            { new: true, runValidators: true }
        ).lean();

        if (!enquiry) {
            return res.status(404).json({ ok: false, error: 'Enquiry not found.' });
        }

        return res.status(200).json({
            ok: true,
            message: 'Enquiry updated.',
            enquiry
        });
    } catch (err) {
        return next(err);
    }
}

async function deleteEnquiry(req, res, next) {
    try {
        const deleted = await Enquiry.findByIdAndDelete(req.params.id).lean();
        if (!deleted) {
            return res.status(404).json({ ok: false, error: 'Enquiry not found.' });
        }

        return res.status(200).json({
            ok: true,
            message: 'Enquiry deleted.',
            deletedId: req.params.id
        });
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    createEnquiry,
    getEnquiries,
    getEnquiryById,
    updateEnquiry,
    deleteEnquiry
};
