const {
    EmbedBuilder,
    PermissionsBitField
} = require("discord.js");

const fs = require("fs");
const path = require("path");

const PREFIX =
    process.env.PREFIX || ".";

const DATA_DIR =
    path.join(__dirname, "..", "data");

const DATA_FILE =
    path.join(DATA_DIR, "server.json");

const EMOJIS = {
    blade: "<:8_blade:1536075833792532600>",
    icecream: "<a:01_iicream:1536090667527184414>",
    exclamation: "<a:1h_v_exclamationmark:1536099391503335424>",
    card: "<a:1h_card:1536099389657976925>",
    heart: "<a:02_hrt:1536090671201521758>",
    skull: "<a:1h_x_skull:1536099395919945841>"
};

// ─────────────────────────────────────
// DATA
// ─────────────────────────────────────

function ensureData() {

    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(
            DATA_DIR,
            { recursive: true }
        );
    }

    if (!fs.existsSync(DATA_FILE)) {

        fs.writeFileSync(
            DATA_FILE,
            JSON.stringify(
                {},
                null,
                2
            )
        );

    }

}

function readData() {

    ensureData();

    try {

        return JSON.parse(
            fs.readFileSync(
                DATA_FILE,
                "utf8"
            )
        );

    } catch {

        return {};

    }

}

function writeData(data) {

    ensureData();

    fs.writeFileSync(
        DATA_FILE,
        JSON.stringify(
            data,
            null,
            2
        )
    );

}

// ─────────────────────────────────────
// HELPERS
// ─────────────────────────────────────

function formatDate(timestamp) {

    return `<t:${Math.floor(timestamp / 1000)}:F>`;

}

function formatCreated(timestamp) {

    return `<t:${Math.floor(timestamp / 1000)}:R>`;

}

async function resolveMember(
    message,
    input
) {

    if (!message.guild) {
        return null;
    }

    if (!input) {
        return message.member;
    }

    const cleaned =
        input
            .replace(
                /^<@!?(\d+)>$/,
                "$1"
            )
            .trim();

    // ID
    if (
        /^\d{15,25}$/.test(
            cleaned
        )
    ) {

        return (
            message.guild.members.cache.get(
                cleaned
            ) ||
            await message.guild.members.fetch(
                cleaned
            ).catch(
                () => null
            )
        );

    }

    const lower =
        cleaned.toLowerCase();

    // Cached
    let member =
        message.guild.members.cache.find(
            m =>
                m.user.username.toLowerCase() === lower ||
                m.user.tag.toLowerCase() === lower ||
                m.displayName.toLowerCase() === lower ||
                m.nickname?.toLowerCase() === lower
        );

    if (member) {
        return member;
    }

    // Search
    const fetched =
        await message.guild.members.fetch({
            query: cleaned,
            limit: 20
        }).catch(
            () => null
        );

    if (fetched) {

        member =
            fetched.find(
                m =>
                    m.user.username.toLowerCase() === lower ||
                    m.user.tag.toLowerCase() === lower ||
                    m.displayName.toLowerCase() === lower ||
                    m.nickname?.toLowerCase() === lower
            );

    }

    return member || null;

}

// ─────────────────────────────────────
// HANDLE SERVER
// ─────────────────────────────────────

async function handleServer(message) {

    if (!message.guild) {
        return false;
    }

    if (
        !message.content.startsWith(
            PREFIX
        )
    ) {
        return false;
    }

    const parts =
        message.content
            .trim()
            .split(/\s+/);

    const command =
        parts[0]
            .slice(PREFIX.length)
            .toLowerCase();

    const args =
        parts.slice(1);

    // ─────────────────────────
    // SERVER INFO
    // ─────────────────────────

    if (
        command === "serverinfo" ||
        command === "si"
    ) {

        const guild =
            message.guild;

        const humans =
            guild.members.cache.filter(
                member =>
                    !member.user.bot
            ).size;

        const bots =
            guild.members.cache.filter(
                member =>
                    member.user.bot
            ).size;

        const embed =
            new EmbedBuilder()
                .setTitle(
                    `${EMOJIS.card} ${guild.name}`
                )
                .setThumbnail(
                    guild.iconURL({
                        size: 512
                    })
                )
                .setDescription(
                    `${EMOJIS.blade} server information`
                )
                .addFields(

                    {
                        name: "owner",
                        value:
                            `<@${guild.ownerId}>`,
                        inline: true
                    },

                    {
                        name: "members",
                        value:
                            `${guild.memberCount}`,
                        inline: true
                    },

                    {
                        name: "humans",
                        value:
                            `${humans}`,
                        inline: true
                    },

                    {
                        name: "bots",
                        value:
                            `${bots}`,
                        inline: true
                    },

                    {
                        name: "channels",
                        value:
                            `${guild.channels.cache.size}`,
                        inline: true
                    },

                    {
                        name: "roles",
                        value:
                            `${guild.roles.cache.size}`,
                        inline: true
                    },

                    {
                        name: "boosts",
                        value:
                            `${guild.premiumSubscriptionCount || 0}`,
                        inline: true
                    },

                    {
                        name: "created",
                        value:
                            formatDate(
                                guild.createdTimestamp
                            )
                    },

                    {
                        name: "id",
                        value:
                            guild.id
                    }
                )
                .setTimestamp();

        await message.reply({
            embeds: [
                embed
            ]
        });

        return true;
    }

    // ─────────────────────────
    // SERVER ICON
    // ─────────────────────────

    if (
        command === "servericon"
    ) {

        const icon =
            message.guild.iconURL({
                extension: "png",
                size: 4096
            });

        if (!icon) {

            await message.reply(
                `${EMOJIS.skull} this server doesn't have an icon.`
            );

            return true;
        }

        await message.reply({

            embeds: [

                new EmbedBuilder()
                    .setTitle(
                        `${EMOJIS.card} server icon`
                    )
                    .setImage(icon)
                    .setDescription(
                        `[open image](${icon})`
                    )

            ]

        });

        return true;
    }

    // ─────────────────────────
    // SERVER BANNER
    // ─────────────────────────

    if (
        command === "serverbanner"
    ) {

        const banner =
            message.guild.bannerURL({
                extension: "png",
                size: 4096
            });

        if (!banner) {

            await message.reply(
                `${EMOJIS.skull} this server doesn't have a banner.`
            );

            return true;
        }

        await message.reply({

            embeds: [

                new EmbedBuilder()
                    .setTitle(
                        `${EMOJIS.card} server banner`
                    )
                    .setImage(banner)
                    .setDescription(
                        `[open image](${banner})`
                    )

            ]

        });

        return true;
    }

    // ─────────────────────────
    // SERVER NAME
    // ─────────────────────────

    if (
        command === "servername" ||
        command === "setservername"
    ) {

        if (
            !message.member.permissions.has(
                PermissionsBitField.Flags.ManageGuild
            )
        ) {

            await message.reply(
                `${EMOJIS.exclamation} you need **manage server** permission.`
            );

            return true;
        }

        const name =
            args.join(" ");

        if (!name) {

            await message.reply(
                `${EMOJIS.exclamation} usage: \`${PREFIX}servername <name>\``
            );

            return true;
        }

        if (name.length > 100) {

            await message.reply(
                `${EMOJIS.skull} server names can only be **100 characters** long.`
            );

            return true;
        }

        try {

            await message.guild.setName(
                name
            );

            await message.reply(
                `${EMOJIS.blade} server name changed to **${name}**.`
            );

        } catch (error) {

            console.error(
                error
            );

            await message.reply(
                `${EMOJIS.skull} i couldn't change the server name.`
            );

        }

        return true;
    }

    // ─────────────────────────
    // SERVER DESCRIPTION
    // ─────────────────────────

    if (
        command === "serverdescription" ||
        command === "setdescription"
    ) {

        if (
            !message.member.permissions.has(
                PermissionsBitField.Flags.ManageGuild
            )
        ) {

            await message.reply(
                `${EMOJIS.exclamation} you need **manage server** permission.`
            );

            return true;
        }

        const description =
            args.join(" ");

        if (!description) {

            await message.reply(
                `${EMOJIS.exclamation} usage: \`${PREFIX}serverdescription <description>\``
            );

            return true;
        }

        if (
            description.length > 1000
        ) {

            await message.reply(
                `${EMOJIS.skull} the server description can only be **1000 characters** long.`
            );

            return true;
        }

        try {

            await message.guild.setDescription(
                description
            );

            await message.reply(
                `${EMOJIS.blade} server description updated.`
            );

        } catch (error) {

            console.error(
                error
            );

            await message.reply(
                `${EMOJIS.skull} i couldn't change the server description.`
            );

        }

        return true;
    }

    // ─────────────────────────
    // PREFIX
    // ─────────────────────────

    if (
        command === "prefix"
    ) {

        const data =
            readData();

        const guildData =
            data[message.guild.id] ||
            {};

        const currentPrefix =
            guildData.prefix ||
            PREFIX;

        if (!args.length) {

            await message.reply(
                `${EMOJIS.card} the current prefix is \`${currentPrefix}\`.`
            );

            return true;
        }

        if (
            !message.member.permissions.has(
                PermissionsBitField.Flags.ManageGuild
            )
        ) {

            await message.reply(
                `${EMOJIS.exclamation} you need **manage server** permission.`
            );

            return true;
        }

        const newPrefix =
            args[0];

        if (
            newPrefix.length > 5
        ) {

            await message.reply(
                `${EMOJIS.skull} the prefix can only be **5 characters** or less.`
            );

            return true;
        }

        if (
            !data[message.guild.id]
        ) {

            data[message.guild.id] =
                {};

        }

        data[message.guild.id].prefix =
            newPrefix;

        writeData(
            data
        );

        await message.reply(
            `${EMOJIS.card} prefix changed to \`${newPrefix}\`.`
        );

        return true;
    }

    // ─────────────────────────
    // MEMBER COUNT
    // ─────────────────────────

    if (
        command === "membercount" ||
        command === "members"
    ) {

        await message.reply(
            `${EMOJIS.icecream} **${message.guild.name}** has **${message.guild.memberCount}** members.`
        );

        return true;
    }

    // ─────────────────────────
    // ROLE INFO
    // ─────────────────────────

    if (
        command === "roleinfo" ||
        command === "ri"
    ) {

        const role =
            message.mentions.roles.first() ||
            message.guild.roles.cache.get(
                args[0]
            );

        if (!role) {

            await message.reply(
                `${EMOJIS.skull} usage: \`${PREFIX}roleinfo @role\``
            );

            return true;
        }

        const embed =
            new EmbedBuilder()
                .setTitle(
                    `${EMOJIS.card} ${role.name}`
                )
                .addFields(

                    {
                        name: "id",
                        value: role.id,
                        inline: true
                    },

                    {
                        name: "members",
                        value:
                            `${role.members.size}`,
                        inline: true
                    },

                    {
                        name: "position",
                        value:
                            `${role.position}`,
                        inline: true
                    },

                    {
                        name: "color",
                        value:
                            role.hexColor,
                        inline: true
                    },

                    {
                        name: "mentionable",
                        value:
                            role.mentionable
                                ? "yes"
                                : "no",
                        inline: true
                    },

                    {
                        name: "hoisted",
                        value:
                            role.hoist
                                ? "yes"
                                : "no",
                        inline: true
                    },

                    {
                        name: "managed",
                        value:
                            role.managed
                                ? "yes"
                                : "no",
                        inline: true
                    }

                );

        await message.reply({
            embeds: [
                embed
            ]
        });

        return true;
    }

    // ─────────────────────────
    // SERVER SETTINGS
    // ─────────────────────────

    if (
        command === "server"
    ) {

        const data =
            readData();

        const guildData =
            data[message.guild.id] ||
            {};

        const embed =
            new EmbedBuilder()
                .setTitle(
                    `${EMOJIS.card} server settings`
                )
                .setDescription(
                    `prefix: \`${guildData.prefix || PREFIX}\``
                )
                .addFields(

                    {
                        name: "server",
                        value:
                            message.guild.name,
                        inline: true
                    },

                    {
                        name: "members",
                        value:
                            `${message.guild.memberCount}`,
                        inline: true
                    },

                    {
                        name: "id",
                        value:
                            message.guild.id,
                        inline: true
                    }

                );

        await message.reply({
            embeds: [
                embed
            ]
        });

        return true;
    }

    return false;
}

module.exports = {
    handleServer,
    resolveMember
};