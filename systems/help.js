const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle
} = require("discord.js");

const commands = require("./commands");

const PREFIX = process.env.PREFIX || ".";

// ─────────────────────────────────────
// EMOJIS
// ─────────────────────────────────────

const EMOJIS = {
    blade: "<:8_blade:1536075833792532600>",
    cream: "<a:01_iicream:1536090667527184414>",
    exclamation: "<a:1h_v_exclamationmark:1536099391503335424>",
    card: "<a:1h_card:1536099389657976925>",
    heart: "<a:02_hrt:1536090671201521758>",
    skull: "<a:1h_x_skull:1536099395919945841>"
};

// ─────────────────────────────────────
// CATEGORY NAMES
// ─────────────────────────────────────

const categoryNames = {
    ticket: "ticket",
    messaging: "messaging",
    users: "users",
    notes: "notes",
    moderation: "moderation",
    massModeration: "mass moderation",
    jails: "jails",
    channels: "channels",
    server: "server",
    utilities: "utilities",
    fun: "fun"
};

// ─────────────────────────────────────
// CATEGORY EMOJIS
// ─────────────────────────────────────

const categoryEmojis = {
    ticket: EMOJIS.card,
    messaging: EMOJIS.heart,
    users: EMOJIS.heart,
    notes: EMOJIS.card,
    moderation: EMOJIS.skull,
    massModeration: EMOJIS.skull,
    jails: EMOJIS.exclamation,
    channels: EMOJIS.card,
    server: EMOJIS.card,
    utilities: EMOJIS.cream,
    fun: EMOJIS.heart
};

// ─────────────────────────────────────
// CATEGORY DESCRIPTIONS
// ─────────────────────────────────────

const categoryDescriptions = {
    ticket: "ticket and support commands",
    messaging: "messaging and communication commands",
    users: "member and user commands",
    notes: "notes and member records",
    moderation: "moderation and punishment commands",
    massModeration: "mass moderation commands",
    jails: "jail and release commands",
    channels: "channel management commands",
    server: "server information and management commands",
    utilities: "utility and information commands",
    fun: "fun and entertainment commands"
};

// ─────────────────────────────────────
// GET CATEGORY
// ─────────────────────────────────────

function getCategory(category) {
    return commands[category] || [];
}

// ─────────────────────────────────────
// CREATE MAIN EMBED
// ─────────────────────────────────────

function createMainEmbed() {
    return new EmbedBuilder()
        .setDescription(
            `${EMOJIS.blade} **cinna commands**\n\n` +
            `${EMOJIS.heart} hello! i'm **cinna**, your all-in-one ` +
            `server assistant.\n\n` +
            `${EMOJIS.exclamation} select a category below ` +
            `to view its available commands.`
        );
}

// ─────────────────────────────────────
// CREATE CATEGORY EMBED
// ─────────────────────────────────────

function createCategoryEmbed(category) {
    const list = getCategory(category);

    const name =
        categoryNames[category] || category;

    const emoji =
        categoryEmojis[category] || EMOJIS.card;

    const categoryDescription =
        categoryDescriptions[category] ||
        "available commands";

    let description =
        `${emoji} **${name}**\n\n` +
        `${EMOJIS.heart} ${categoryDescription}.\n\n`;

    if (!list.length) {
        description +=
            `${EMOJIS.exclamation} no commands available.`;
    } else {
        for (const [command, usage] of list) {
            description +=
                `\`${command}\` — ${usage}\n`;
        }
    }

    // Discord embed description limit
    if (description.length > 4096) {
        description =
            description.slice(0, 4080) +
            "\n\n...";
    }

    return new EmbedBuilder()
        .setDescription(description);
}

// ─────────────────────────────────────
// CREATE DROPDOWN
// ─────────────────────────────────────

function createHelpMenu() {
    const options = [];

    // Orden específico del help
    const categoryOrder = [
        "ticket",
        "messaging",
        "users",
        "notes",
        "moderation",
        "massModeration",
        "jails",
        "channels",
        "server",
        "utilities",
        "fun"
    ];

    for (const category of categoryOrder) {
        const list = commands[category];

        // No mostrar categorías vacías
        if (!Array.isArray(list) || list.length === 0) {
            continue;
        }

        options.push({
            label:
                categoryNames[category] ||
                category,

            value: category,

            description:
                categoryDescriptions[category] ||
                "view commands",

            emoji:
                categoryEmojis[category] ||
                EMOJIS.card
        });
    }

    return new StringSelectMenuBuilder()
        .setCustomId("cinna_help_category")
        .setPlaceholder("select a category...")
        .addOptions(options);
}

// ─────────────────────────────────────
// CREATE BACK BUTTON
// ─────────────────────────────────────

function createBackButton() {
    return new ButtonBuilder()
        .setCustomId("cinna_help_back")
        .setLabel("back")
        .setEmoji(EMOJIS.blade)
        .setStyle(ButtonStyle.Secondary);
}

// ─────────────────────────────────────
// CREATE HELP COMPONENTS
// ─────────────────────────────────────

function createHelpComponents(showBack = false) {
    const menu = createHelpMenu();

    const menuRow =
        new ActionRowBuilder()
            .addComponents(menu);

    if (!showBack) {
        return [menuRow];
    }

    const backRow =
        new ActionRowBuilder()
            .addComponents(
                createBackButton()
            );

    return [
        menuRow,
        backRow
    ];
}

// ─────────────────────────────────────
// CREATE HELP
// ─────────────────────────────────────

function createHelpEmbed() {
    return createMainEmbed();
}

// ─────────────────────────────────────
// HANDLE HELP COMMAND
// ─────────────────────────────────────

async function handleHelp(message) {
    if (message.author.bot) {
        return false;
    }

    const content =
        message.content
            .toLowerCase()
            .trim();

    if (
        content !== `${PREFIX}help` &&
        content !== `${PREFIX}h`
    ) {
        return false;
    }

    await message.reply({
        embeds: [
            createMainEmbed()
        ],

        components:
            createHelpComponents(false)
    });

    return true;
}

// ─────────────────────────────────────
// HANDLE HELP INTERACTIONS
// ─────────────────────────────────────

async function handleHelpInteraction(interaction) {

    // ─────────────────────────
    // DROPDOWN
    // ─────────────────────────

    if (
        interaction.isStringSelectMenu() &&
        interaction.customId ===
            "cinna_help_category"
    ) {
        const category =
            interaction.values[0];

        // Make sure the selected category exists
        if (!commands[category]) {
            await interaction.reply({
                content:
                    "That help category doesn't exist.",
                ephemeral: true
            });

            return true;
        }

        await interaction.update({
            embeds: [
                createCategoryEmbed(category)
            ],

            components:
                createHelpComponents(true)
        });

        return true;
    }

    // ─────────────────────────
    // BACK BUTTON
    // ─────────────────────────

    if (
        interaction.isButton() &&
        interaction.customId ===
            "cinna_help_back"
    ) {
        await interaction.update({
            embeds: [
                createMainEmbed()
            ],

            components:
                createHelpComponents(false)
        });

        return true;
    }

    return false;
}

// ─────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────

module.exports = {
    handleHelp,
    handleHelpInteraction,
    createHelpEmbed
};