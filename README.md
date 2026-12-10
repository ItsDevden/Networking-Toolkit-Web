# DevDen Networking Toolkit — Web

*Just an Excel sheet that got slightly out of hand.*

## Website

<h1 align="center">
  <a href="https://itsdevden.github.io/Networking-Toolkit-Web/">
    LAUNCH NETWORKING TOOLKIT
  </a>
</h1>

Runs directly in your browser, on desktop or mobile. No installation, no account registration required for normal use.

Originally made because I needed something to make network planning and documentation less annoying during my IT education.

It started with subnet calculations and an IP list. Then I needed topology diagrams, configuration tools, shared projects and proper documentation.

At some point, apparently, I decided to build a document editor as well.

The Toolkit is free to use and is intended primarily for IT students, but there's nothing stopping anyone else from using it.

---

## What's included?

### Network Planning

The idea is to plan the network before touching the actual equipment. Having everything written down beforehand tends to make troubleshooting considerably less painful.

#### Topology

- Create physical and logical network diagrams.
- Add routers, switches, servers, clients and other network devices.
- Connect devices and define their interfaces.
- Move and organize devices freely.
- Document connections between equipment.
- Add labels and annotations.
- Include topology diagrams directly in your documentation.

#### IP Plan

- Organize networks and devices into separate LANs.
- Document IP addresses, subnet masks, gateways and interfaces.
- Manage devices and their network assignments.
- Identify duplicate or invalid IP addresses.
- Keep track of which equipment belongs to which network.
- Export addressing tables for documentation.

Basically, the Excel sheet that started all of this.

#### VLSM Planner

- Calculate variable-length IPv4 subnet allocations.
- Define networks based on host requirements.
- Calculate network addresses, usable host ranges and broadcast addresses.
- Display subnet masks, prefixes and available hosts.
- Organize subnet allocations within a parent network.
- Transfer relevant information into the network plan.

#### VLAN Planner

- Define VLAN IDs and names.
- Assign IPv4 subnets and default gateways.
- Configure access and trunk ports.
- Define native and allowed VLANs.
- Check for overlapping networks and invalid gateway addresses.
- Generate Cisco VLAN configurations.
- Generate router-on-a-stick or SVI configuration drafts.
- Save generated configurations in the project.
- Insert VLAN tables directly into documentation.

The current VLAN Planner focuses on planning one switch and optional inter-VLAN routing.

It generates configuration drafts, not an entire simulated network. You'll still need to understand what you're configuring.

---

## Implementation

Planning a network is one thing. Making it actually work is another.

### Configuration Builder

Create, edit and organize Cisco IOS configurations without having to keep everything in separate text files.

- Router and switch configuration templates.
- Blank configurations for manual editing.
- Editable CLI workspace with syntax highlighting.
- Device-specific configurations.
- Configuration fragments and reusable modules.
- Personal configuration templates.
- Project-specific configuration storage.
- Copy configurations for use on actual equipment.
- Include configurations directly in documentation.
- Store generated VLAN configurations alongside other device configurations.

The generated configurations should always be reviewed before being applied.

Just because a command looks correct doesn't necessarily mean it's correct for your equipment.

### Design Review

Review the planned network before implementing it.

- Inspect addressing and network assignments.
- Identify potential configuration and design issues.
- Review devices and their connections.
- Document issues that need attention.
- Keep track of design decisions.

The intention is to catch mistakes before spending an hour trying to figure out why something won't ping.

### Verification

A dedicated workspace for documenting whether the network actually works as intended.

- Create verification checklists.
- Organize checks by device.
- Document test results.
- Track completed and outstanding checks.
- Keep verification alongside the network plan.
- Include verification results in the final documentation.

### Access Matrix

Plan which users and groups should have access to which resources.

- Define users and groups.
- Define resources.
- Organize access permissions.
- Visualize access through a permission matrix.
- Document intended access restrictions.
- Include the matrix in project documentation.

The Access Matrix is a planning and documentation tool. It does not directly configure Active Directory, NTFS permissions or network access lists.

---

## Documentation

This part of the Toolkit originally started as a place to write a few notes.

It is no longer just a place to write a few notes.

### Notes

A built-in Word-style document editor designed around technical documentation.

- Multiple documents within a project.
- A4 document layout.
- Cover pages.
- Headings and text formatting.
- Automatic and manual page breaks.
- Headers and footers.
- Page numbering.
- Tables.
- Images and screenshots.
- Bulleted and numbered lists.
- Table of contents.
- Hyperlinks.
- CLI and code blocks.
- Undo and redo.
- Browser-based spellchecking.
- English and Danish spellcheck language selection.
- Word document import.
- Basic Markdown import.
- Word document export.
- Printing and PDF export through the browser.

The editor also includes familiar document formatting controls, so writing documentation doesn't require learning an entirely different way of working.

It's not Microsoft Word, nor is it intended to replace every feature Microsoft Word has.

It's intended to let you write your technical documentation in the same workspace where you planned and configured your network.

### Integrated Networking Content

Networking information can be inserted directly into the document editor.

This includes:

- Physical topology.
- Logical topology.
- IP plans.
- Individual LAN tables.
- VLSM calculations.
- VLAN tables.
- VLAN port assignments.
- Device information.
- Access matrices.
- CLI configurations.
- Verification results.

There are two ways to insert networking content:

**Snapshots**

A copy of the current content that can be edited independently inside the document.

**Live references**

Linked content that can reflect changes made to the original networking data.

This means you don't necessarily have to manually update the same IP table in three different places every time you change an address.

### Drag-and-drop Documentation

Networking content can be dragged directly into existing documentation through the Export workspace.

Instead of having all the networking information placed at the end of a document, you can decide exactly where it belongs.

For example:

1. Explain the network design.
2. Insert the topology.
3. Explain the connections between devices.
4. Insert the IP plan.
5. Explain the subnet allocations.
6. Insert the router configurations.
7. Document the configuration choices.
8. Insert verification results.

You can move inserted content around and continue writing before or after it.

The idea is to let people structure their own documentation rather than forcing everyone to follow the same layout.

Removing an inserted reference from the document does not remove the original networking data.

---

## Export

The Export workspace brings the different parts of a project together.

- Select which sections to include.
- Change the order of exported sections.
- Arrange networking content inside Notes.
- Export a document without including duplicate standalone sections.
- Generate project documentation.
- Export Word documents.
- Print or save documentation as PDF.
- Export supported tables as Excel or CSV.
- Export complete project copies as JSON.

The available export formats depend on the section being exported.

JSON project exports can also be used as backups or imported into another workspace.

I would recommend keeping a backup of anything important. Preferably before something goes wrong, rather than afterwards.

---

## Project Management

### Solo Mode

Work on your own projects without joining a group or creating an account.

- Create and manage projects.
- Save project-specific networking data.
- Keep documentation alongside the project.
- Create reusable templates.
- Import and export project copies.
- Work independently of other users.
- Download an offline copy of the Toolkit.

Solo project data is stored locally in the browser.

This also means clearing your browser's website data can remove locally stored projects.

Export your important projects before clearing browser data or moving to another computer.

### Project Templates

Save existing setups for use in future projects.

Instead of starting from scratch every time you need to document a network, you can reuse an existing project or configuration template.

Useful for school assignments, lab environments and projects that follow a similar structure.

---

## Group Collaboration

The main reason the web version originally existed.

You can work on projects alone, but apparently that wasn't enough, so now multiple people can work on the same project.

Groups work through a shared code. No account registration needed.

- **Create or join groups:** Share a code with someone and they can join your workspace.
- **Shared projects:** Work on topology diagrams, network charts, checklists, configurations and notes together.
- **Near-live synchronization:** Changes are synchronized between connected users through Supabase.
- **Section and element locking:** Helps prevent multiple people from editing the same thing at the same time.
- **Solo mode:** Your personal projects stay separate from group projects.
- **Multiple group memberships:** Work with different groups without having to permanently leave your other workspaces.
- **Import and export:** Move project copies between Solo and groups without silently overwriting either.
- **Recovery mechanisms:** Help preserve work during synchronization conflicts or connection problems.

Closing your browser doesn't automatically mean you've left a group. That would be rather inconvenient.

Group collaboration is intended for shared school assignments and similar projects where several people need access to the same documentation.

Synchronization and locking help reduce conflicts, but that doesn't mean conflicts are impossible.

---

## Reference

Not everything needs to be part of a project.

The Toolkit also includes standalone networking tools and reference material.

### IPv4 Subnetting

- Decimal, binary and hexadecimal conversion.
- Interactive bit manipulation.
- Subnet masks and CIDR prefixes.
- Network and host calculations.
- Network and broadcast addresses.
- Usable host ranges.

### IPv6 Subnetting

- IPv6 address representation.
- Expanded and compressed notation.
- Hexadecimal address groups.
- Network prefix calculations.
- IPv6 subnet planning.

### FLSM

- Fixed-length subnet calculations.
- Equal-sized network allocations.
- Network ranges and subnet masks.
- Exportable calculation results.

### OSI Model

- Interactive representation of the seven OSI layers.
- Encapsulation and decapsulation.
- Examples of how data travels through a network.
- Reference material for the different layers.

### Prefix Guide

A reference for subnet masks, CIDR prefixes, network sizes and available hosts.

Useful when you don't feel like calculating the same subnet mask for the twentieth time that day.

### Cisco CLI Reference

Cisco IOS commands and configuration examples covering common networking tasks.

Intended as a reference while configuring equipment or writing documentation.

The Toolkit is supposed to help you understand what you're doing, not remove the need to understand it.

---

## Feedback

The Toolkit includes a built-in feedback system.

If something doesn't work, something is missing, or something could simply be done better, you can submit feedback directly through the application.

- Bug reports.
- Feature suggestions.
- General feedback.
- Optional screenshot attachments.

Feedback can be submitted without creating an account.

Reports are collected through the existing administrative system, where they can be reviewed, prioritized and marked according to their current status.

Some features in the Toolkit exist because other students requested them.

If there's something useful missing, I'd rather know about it than have people work around it indefinitely.

---

## Offline Version

The web version includes an option to download a standalone HTML copy of the Toolkit.

Open the Toolkit and select **Offline copy** to download it.

The downloaded version can be opened directly in your browser without requiring a connection to GitHub Pages.

The core networking calculations and local workspace functionality are handled in the browser.

Cloud-dependent functionality, such as group synchronization and online feedback, requires an internet connection.

Of course there's an offline version. It's a networking toolkit. Having to connect to the internet to troubleshoot why you can't connect to the internet would be a bit unfortunate.

---

## Desktop Version

[![Desktop Repository](https://img.shields.io/badge/GitHub-Desktop_Repository-775b86?style=flat-square&logo=github&logoColor=white)](https://github.com/ItsDevden/Networking-toolkit)

The original desktop predecessor, with the core networking tools bundled for offline use.

The desktop version represents an earlier stage of the project. Active development is focused on the web version.

The desktop repository also covers the project's history, networking calculations and technical jargon.

---

## For the nerds

The networking calculations and the rest of the Toolkit's original technical background are explained in the [desktop repository](https://github.com/ItsDevden/Networking-toolkit#for-the-nerds).

This section is mostly about the web-specific stuff.

### Frontend

HTML5, CSS3 and vanilla JavaScript.

The interface, networking calculations, topology tools and document editor run directly in the browser.

There is no dedicated application server performing subnet calculations or generating Cisco commands.

The browser already has enough processing power to calculate a subnet mask. There isn't much reason to send that calculation somewhere else.

### Application Structure

| Directory | Purpose |
| --- | --- |
| `Source/` | Main application source code |
| `Source/modules/` | Individual application modules |
| `docs/` | GitHub Pages deployment |
| `SQL/` | Supabase database setup and migrations |
| `tests/` | Application and regression tests |
| `tools/` | Build and packaging utilities |

The application source is organized into modules which are combined into the browser application.

The offline version is generated from the application source.

The repository also contains automated browser tests covering various parts of the Toolkit, including document editing, networking tools, project management and collaboration workflows.

### Local Storage

Solo projects are stored locally in the browser.

This allows users to work without registering an account or depending on a database connection for normal networking tasks.

Project data can be exported as JSON for backups and transfers.

Browser storage is specific to the browser and website origin, so moving to another browser or changing the website domain does not automatically transfer locally stored data.

### Supabase

Shared groups, project data and feedback are stored in Supabase PostgreSQL.

Supabase handles:

- Shared workspaces.
- Group memberships.
- Project synchronization.
- Revision handling.
- Editing locks.
- Administrative authentication.
- Feedback submissions.
- Feedback management.
- Screenshot attachments.

Networking calculations and local document editing are still handled client-side.

The database exists primarily for functionality that requires communication between users.

### Synchronization

Clients communicate with Supabase through HTTPS requests and Realtime WebSocket connections where available.

Adaptive polling is also used to retrieve changes and maintain synchronization.

Revision checks help detect changes made by other users, while section and element locking reduce the chances of people overwriting each other's work.

Local recovery mechanisms help preserve unsynchronized changes when connection problems occur.

The objective is to provide shared editing without requiring every single action to become a database request.

### Groups and Authentication

Members join groups using a generated code and a display name.

Normal users are not required to create a conventional user account.

Administrative access uses Supabase Authentication and backend authorization.

Administrative functionality is restricted through backend permission checks, rather than simply hiding buttons in the frontend.

### Database Security

The database uses PostgreSQL functions, permissions and Row Level Security where applicable to restrict access.

Feedback submissions and administrative feedback operations are handled separately.

Feedback includes basic submission limits and screenshot size restrictions to reduce unnecessary database usage and abuse.

These measures are not intended to be a complete anti-spam or enterprise security system.

### Documentation Engine

The built-in document editor handles formatted text, tables, images, page layouts, document references and other document elements within the browser.

Networking content can be inserted either as independent snapshots or as references to existing project data.

Word document support and export functionality are also handled client-side.

The editor is designed around the requirements of technical documentation rather than attempting to reproduce every feature of a general-purpose word processor.

### Hosting

GitHub Pages hosts the static website.

Supabase handles shared project data, collaboration and other online functionality.

The core networking tools do not require a separate application server.

Group synchronization obviously requires a connection.

Turns out it's rather difficult to synchronize changes with people you're not connected to.

---

## Development

The Toolkit is actively developed alongside my IT education.

A large part of its development comes from encountering something inconvenient during an assignment and deciding that there should be a better way of doing it.

What started as a personal tool has gradually become something other students use as well.

Because of that, preserving existing projects and documentation is an important part of future updates.

New functionality should not require existing users to start over.

Database changes, document format changes and synchronization changes need to be handled with existing data in mind.

There will be bugs. There will be things that could be done better. There will probably also be features I originally had absolutely no intention of implementing.

That's generally how this project has developed so far.

---

## Future Development

Some of the areas I would like to expand on:

- More advanced VLAN planning.
- Routing configuration tools.
- ACL planning.
- NAT and PAT planning.
- DHCP planning.
- More extensive configuration validation.
- Windows Server documentation tools.
- Active Directory planning.
- Group Policy planning.
- File server permission planning.
- Improved project recovery.
- Further integration between networking and documentation.
- General improvements based on user feedback.

These are areas of interest, not promises or release dates.

The Toolkit is developed around actual requirements rather than adding features simply to make the feature list longer.

Although looking at this README, that argument might be getting slightly difficult to defend.

---

## Pricing

Free.

No subscription, no premium version and no networking calculations hidden behind a paywall.

I originally made this because I needed it myself. Other people might as well get some use out of it too.

---

## Copyright & Usage

Copyright © 2026 DenDev. All rights reserved.

The source code is publicly available for viewing and educational reference.

No license is granted to copy, modify, redistribute or commercially exploit the software without prior written permission, except as permitted by applicable law and GitHub's Terms of Service.

For permissions or licensing inquiries, contact the repository owner.
