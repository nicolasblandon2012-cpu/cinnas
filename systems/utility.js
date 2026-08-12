const {
    EmbedBuilder,
    PermissionsBitField
} = require("discord.js");

const startTime = Date.now();

const EMOJIS = {
    blade: "<:8_blade:1536075833792532600>",
    icecream: "<a:01_iicream:1536090667527184414>",
    exclamation: "<a:1h_v_exclamationmark:1536099391503335424>",
    card: "<a:1h_card:1536099389657976925>",
    heart: "<a:02_hrt:1536090671201521758>",
    skull: "<a:1h_x_skull:1536099395919945841>"
};

// ─────────────────────────────────────
// HELPERS
// ─────────────────────────────────────

function formatUptime(ms) {

    const seconds =
        Math.floor(ms / 1000);

    const days =
        Math.floor(
            seconds / 86400
        );

    const hours =
        Math.floor(
            (seconds % 86400) / 3600
        );

    const minutes =
        Math.floor(
            (seconds % 3600) / 60
        );

    const secs =
        seconds % 60;

    const parts = [];

    if (days) {
        parts.push(`${days}d`);
    }

    if (hours) {
        parts.push(`${hours}h`);
    }

    if (minutes) {
        parts.push(`${minutes}m`);
    }

    if (
        secs ||
        parts.length === 0
    ) {
        parts.push(`${secs}s`);
    }

    return parts.join(" ");
}

function formatDate(timestamp) {

    return `<t:${Math.floor(timestamp / 1000)}:F>`;

}

// ─────────────────────────────────────
// RESOLVE MEMBER
// ─────────────────────────────────────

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

async function resolveMemberFromArgs(
    message,
    args
) {

    if (!args.length) {
        return message.member;
    }

    return resolveMember(
        message,
        args.join(" ")
    );
}

// ─────────────────────────────────────
// HANDLE UTILITY
// ─────────────────────────────────────

async function handleUtility(message) {

    if (!message.guild) {
        return false;
    }

    const PREFIX =
        process.env.PREFIX || ".";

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
    // PING
    // ─────────────────────────

    if (
        command === "ping"
    ) {

        const sent =
            await message.reply(
                `${EMOJIS.icecream} checking...`
            );

        const latency =
            sent.createdTimestamp -
            message.createdTimestamp;

        await sent.edit(
            `${EMOJIS.exclamation} pong! **${latency}ms** · websocket **${message.client.ws.ping}ms**`
        );

        return true;
    }

    // ─────────────────────────
    // UPTIME
    // ─────────────────────────

    if (
        command === "uptime"
    ) {

        await message.reply(
            `${EMOJIS.icecream} i've been online for **${formatUptime(Date.now() - startTime)}**.`
        );

        return true;
    }

    // ─────────────────────────
    // BOT INFO
    // ─────────────────────────

    if (
        command === "botinfo" ||
        command === "about"
    ) {

        const client =
            message.client;

        const totalUsers =
            client.guilds.cache.reduce(
                (total, guild) =>
                    total +
                    guild.memberCount,
                0
            );

        const embed =
            new EmbedBuilder()
                .setTitle(
                    `${EMOJIS.heart} Cinna`
                )
                .setThumbnail(
                    client.user.displayAvatarURL({
                        size: 256
                    })
                )
                .setDescription(
                    "your cute all-in-one Discord bot."
                )
                .addFields(

                    {
                        name: "servers",
                        value:
                            `${client.guilds.cache.size}`,
                        inline: true
                    },

                    {
                        name: "users",
                        value:
                            `${totalUsers}`,
                        inline: true
                    },

                    {
                        name: "ping",
                        value:
                            `${client.ws.ping}ms`,
                        inline: true
                    },

                    {
                        name: "uptime",
                        value:
                            formatUptime(
                                Date.now() -
                                startTime
                            ),
                        inline: true
                    },

                    {
                        name: "discord.js",
                        value:
                            `v${require("discord.js").version}`,
                        inline: true
                    },

                    {
                        name: "node.js",
                        value:
                            process.version,
                        inline: true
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
    // INVITE
    // ─────────────────────────

    if (
        command === "invite" ||
        command === "inv"
    ) {

        const clientId =
            message.client.user.id;

        const url =
            `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`;

        await message.reply({

            embeds: [

                new EmbedBuilder()
                    .setTitle(
                        `${EMOJIS.heart} invite Cinna`
                    )
                    .setDescription(
                        `[click here to invite me](${url})`
                    )

            ]

        });

        return true;
    }

    // ─────────────────────────
    // USERINFO
    // ─────────────────────────

    if (
        command === "userinfo" ||
        command === "ui" ||
        command === "user" ||
        command === "whois"
    ) {

        const member =
            await resolveMemberFromArgs(
                message,
                args
            );

        if (!member) {

            await message.reply(
                `${EMOJIS.skull} i couldn't find that member.`
            );

            return true;
        }

        const user =
            member.user;

        const roles =
            member.roles.cache
                .filter(
                    role =>
                        role.id !==
                        message.guild.id
                )
                .sort(
                    (a, b) =>
                        b.position -
                        a.position
                )
                .map(
                    role =>
                        role.toString()
                )
                .slice(
                    0,
                    15
                );

        const embed =
            new EmbedBuilder()
                .setTitle(
                    `${EMOJIS.card} ${user.tag}`
                )
                .setThumbnail(
                    user.displayAvatarURL({
                        size: 512
                    })
                )
                .addFields(

                    {
                        name: "user",
                        value:
                            `<@${user.id}>`,
                        inline: true
                    },

                    {
                        name: "id",
                        value:
                            user.id,
                        inline: true
                    },

                    {
                        name: "bot",
                        value:
                            user.bot
                                ? "yes"
                                : "no",
                        inline: true
                    },

                    {
                        name: "username",
                        value:
                            user.username,
                        inline: true
                    },

                    {
                        name: "nickname",
                        value:
                            member.nickname ||
                            "none",
                        inline: true
                    },

                    {
                        name: "account created",
                        value:
                            formatDate(
                                user.createdTimestamp
                            )
                    },

                    {
                        name: "joined server",
                        value:
                            member.joinedTimestamp
                                ? formatDate(
                                      member.joinedTimestamp
                                  )
                                : "unknown"
                    },

                    {
                        name: `roles [${roles.length}]`,
                        value:
                            roles.length
                                ? roles.join(" ")
                                : "none"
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
    // AVATAR
    // ─────────────────────────

    if (
        command === "avatar" ||
        command === "av"
    ) {

        const member =
            await resolveMemberFromArgs(
                message,
                args
            );

        if (!member) {

            await message.reply(
                `${EMOJIS.skull} member not found.`
            );

            return true;
        }

        const avatar =
            member.user.displayAvatarURL({
                extension: "png",
                size: 4096
            });

        await message.reply({

            embeds: [

                new EmbedBuilder()
                    .setTitle(
                        `${EMOJIS.heart} ${member.user.username}'s avatar`
                    )
                    .setImage(avatar)
                    .setDescription(
                        `[open image](${avatar})`
                    )

            ]

        });

        return true;
    }

    // ─────────────────────────
    // BANNER
    // ─────────────────────────

    if (
        command === "banner"
    ) {

        const member =
            await resolveMemberFromArgs(
                message,
                args
            );

        if (!member) {

            await message.reply(
                `${EMOJIS.skull} member not found.`
            );

            return true;
        }

        const user =
            await message.client.users.fetch(
                member.id,
                {
                    force: true
                }
            );

        const banner =
            user.bannerURL({
                extension: "png",
                size: 4096
            });

        if (!banner) {

            await message.reply(
                `${EMOJIS.skull} **${user.username}** doesn't have a profile banner.`
            );

            return true;
        }

        await message.reply({

            embeds: [

                new EmbedBuilder()
                    .setTitle(
                        `${EMOJIS.card} ${user.username}'s banner`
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
    // PERMISSIONS
    // ─────────────────────────

    if (
        command === "permissions" ||
        command === "perms"
    ) {

        const member =
            await resolveMemberFromArgs(
                message,
                args
            );

        if (!member) {

            await message.reply(
                `${EMOJIS.skull} member not found.`
            );

            return true;
        }

        const permissions =
            member.permissions.toArray();

        const formatted =
            permissions.length
                ? permissions
                      .map(
                          permission =>
                              `\`${permission}\``
                      )
                      .join(", ")
                : "none";

        await message.reply({

            embeds: [

                new EmbedBuilder()
                    .setTitle(
                        `${EMOJIS.card} ${member.user.username}'s permissions`
                    )
                    .setDescription(
                        formatted
                    )

            ]

        });

        return true;
    }

    // ─────────────────────────
    // ID
    // ─────────────────────────

    if (
        command === "id"
    ) {

        const member =
            await resolveMemberFromArgs(
                message,
                args
            );

        if (!member) {

            await message.reply(
                `${EMOJIS.skull} member not found.`
            );

            return true;
        }

        await message.reply(
            `${EMOJIS.exclamation} **${member.user.username}**'s ID is \`${member.id}\`.`
        );

        return true;
    }

    // ─────────────────────────
    // CREATED
    // ─────────────────────────

    if (
        command === "created"
    ) {

        const member =
            await resolveMemberFromArgs(
                message,
                args
            );

        if (!member) {

            await message.reply(
                `${EMOJIS.skull} member not found.`
            );

            return true;
        }

        await message.reply(
            `${EMOJIS.card} **${member.user.username}** created their account ${formatDate(member.user.createdTimestamp)}.`
        );

        return true;
    }

    // ─────────────────────────
    // EMOJI
    // ─────────────────────────

    if (
        command === "emoji"
    ) {

        const emoji =
            message.guild.emojis.cache.get(
                args[0]
            ) ||
            message.guild.emojis.cache.find(
                emoji =>
                    emoji.name === args[0]
            );

        if (!emoji) {

            await message.reply(
                `${EMOJIS.skull} emoji not found.`
            );

            return true;
        }

        const url =
            emoji.imageURL({
                extension: "png",
                size: 4096
            });

        await message.reply({

            embeds: [

                new EmbedBuilder()
                    .setTitle(
                        `${EMOJIS.icecream} ${emoji.name}`
                    )
                    .setImage(url)
                    .setDescription(
                        `[open image](${url})`
                    )

            ]

        });

        return true;
    }

    // ─────────────────────────
    // SAY
    // ─────────────────────────

    if (
        command === "say" ||
        command === "echo"
    ) {

        if (
            !message.member.permissions.has(
                PermissionsBitField.Flags.ManageMessages
            )
        ) {

            await message.reply(
                `${EMOJIS.skull} you need **manage messages**.`
            );

            return true;
        }

        const text =
            args.join(" ");

        if (!text) {

            await message.reply(
                `${EMOJIS.skull} usage: \`${PREFIX}say <message>\``
            );

            return true;
        }

        await message.delete().catch(
            () => {}
        );

        await message.channel.send(
            text
        );

        return true;
    }

    // ─────────────────────────
    // POLL
    // ─────────────────────────

    if (
        command === "poll"
    ) {

        const question =
            args.join(" ");

        if (!question) {

            await message.reply(
                `${EMOJIS.skull} usage: \`${PREFIX}poll <question>\``
            );

            return true;
        }

        const poll =
            await message.channel.send({

                embeds: [

                    new EmbedBuilder()
                        .setTitle(
                            `${EMOJIS.card} poll`
                        )
                        .setDescription(
                            question
                        )
                        .setFooter({
                            text:
                                `started by ${message.author.tag}`
                        })

                ]

            });

        await poll.react("👍");
        await poll.react("👎");

        return true;
    }

    return false;
}

module.exports = {
    handleUtility,
    resolveMember
};